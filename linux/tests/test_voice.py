"""Testes do daemon de voz (sem sherpa e sem audio): python linux/tests/test_voice.py"""
from __future__ import annotations

import array
import json
import os
import shutil
import struct
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

LINUX = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LINUX))

import harumi_voice as hv  # noqa: E402

REPO = LINUX.parent
ASSET_MODEL = REPO / "app/src/main/assets/models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11"


def tone(n=4410, v=0.1):
    return array.array("f", [v] * n)


class FakePlayer:
    instances = []

    def __init__(self, cmd):
        self.cmd = cmd
        self.data = b""
        self.finished = False
        self.killed = False
        FakePlayer.instances.append(self)

    def write(self, b):
        if self.killed:
            raise BrokenPipeError()
        self.data += b

    def finish(self):
        self.finished = True

    def kill(self):
        self.killed = True


class FakeEngine:
    def __init__(self, ready=True, delay=0.0):
        self.ready = ready
        self.error = None if ready else "sherpa indisponivel: ImportError"
        self.delay = delay
        self.calls = []

    def load(self):
        pass

    def synth(self, text, steps, sid=2, speed=1.25):
        self.calls.append((text, steps))
        time.sleep(self.delay)
        return tone(2205), 44100


def wait_for(cond, timeout=3.0):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if cond():
            return True
        time.sleep(0.01)
    return False


def make_daemon(tmp, engine=None, builder=hv._aplay, **kw):
    FakePlayer.instances = []
    d = hv.VoiceDaemon(tmp, engine=engine or FakeEngine(), player_builder=builder, player_factory=FakePlayer,
                       warmup_s=-1, thermal_check=kw.pop("thermal_check", lambda: False), **kw)
    d.start()
    return d


class TextTests(unittest.TestCase):
    def test_for_speech(self):
        self.assertEqual(hv.for_speech("Oi, eu sou a Harumi!"), "Oi, eu sou a Rarumi!")
        self.assertEqual(hv.for_speech("harumi e HARUMI"), "Rarumi e Rarumi")
        self.assertEqual(hv.for_speech("a harumizinha"), "a harumizinha")
        self.assertEqual(hv.for_speech("Harumi_2 e xHarumi e Harumi1"), "Harumi_2 e xHarumi e Harumi1")
        self.assertEqual(hv.for_speech("(Harumi)"), "(Rarumi)")
        self.assertEqual(hv.for_speech(None), "")

    def test_splitter(self):
        f = hv.split_sentences
        self.assertEqual(f("Oi! Tudo bem? Sim."), ["Oi!", "Tudo bem?", "Sim."])
        self.assertEqual(f("A versao 2.0 saiu. Veja."), ["A versao 2.0 saiu.", "Veja."])
        self.assertEqual(f("Faltam 5 km. Siga em frente."), ["Faltam 5 km. Siga em frente."])
        self.assertEqual(f("Veja o item 1. Depois o 2."), ["Veja o item 1. Depois o 2."])
        self.assertEqual(f("Bom... vamos la. Certo."), ["Bom...", "vamos la.", "Certo."])
        self.assertEqual(f("Sem pontuacao final"), ["Sem pontuacao final"])
        self.assertEqual(f('Ele disse "oi." Depois saiu.'), ['Ele disse "oi."', "Depois saiu."])
        self.assertEqual(f("..."), [])
        self.assertEqual(f(""), [])

    def test_splitter_incremental_like_java(self):
        sp = hv.SentenceSplitter()
        self.assertEqual(sp.feed("Oi. Tudo"), ["Oi."])
        self.assertEqual(sp.feed("Oi. Tudo bem."), [])  # fim do texto ainda nao conta
        self.assertEqual(sp.flush(), "Tudo bem.")


class Hau1Tests(unittest.TestCase):
    def test_roundtrip(self):
        data = hv.encode_hau1(tone(10, 0.5), 44100)
        a, rate = hv.decode_hau1(data)
        self.assertEqual(rate, 44100)
        self.assertEqual(list(a), [0.5] * 10)

    def test_invalid(self):
        good = hv.encode_hau1(tone(10), 44100)
        for bad in (b"", b"HAU1", b"XXXX" + good[4:], good[:-1], good + b"\0", good[:12],
                    b"HAU1" + struct.pack("<II", 44100, 0), b"HAU1" + struct.pack("<II", 5, 1) + b"\0\0\0\0"):
            with self.assertRaises(ValueError):
                hv.decode_hau1(bad)


class CacheTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="harumi-voice-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)

    def test_static_lookup(self):
        d = self.tmp / "cache-aprovado"
        d.mkdir()
        (d / "greeting.f32").write_bytes(hv.encode_hau1(tone(100), 44100))
        (d / "quebrado.f32").write_bytes(b"HAU1xx")
        (d / "manifest.json").write_text(json.dumps({"clips": [
            {"id": "greeting", "text": "Oi, Lucas!  Eu sou a Harumi!"},
            {"id": "quebrado", "text": "Frase quebrada."},
            {"id": "../fora", "text": "Mal intencionado."}]}), encoding="utf-8")
        c = hv.StaticCache(d)
        hit = c.lookup("Oi, Lucas! Eu sou a Harumi!")
        self.assertIsNotNone(hit)
        self.assertEqual(len(hit[0]), 100)
        self.assertIsNone(c.lookup("Frase quebrada."))
        self.assertIsNone(c.lookup("Mal intencionado."))
        self.assertIsNone(c.lookup("outra coisa"))
        self.assertIsNone(hv.StaticCache(self.tmp / "nada").lookup("x"))

    def test_dynamic_lru(self):
        c = hv.DynamicCache(self.tmp / "dyn", max_bytes=3 * (12 + 400) + 10)
        keys = [hv.DynamicCache.key(24, 2, 1.25, "t%d" % i) for i in range(5)]
        self.assertEqual(len(set(keys)), 5)
        self.assertNotEqual(keys[0], hv.DynamicCache.key(12, 2, 1.25, "t0"))
        for i, k in enumerate(keys):
            c.put(k, tone(100), 44100)
            os.utime(c.dir / (k + ".f32"), (1000 + i, 1000 + i))
        left = sorted(p.stem for p in c.dir.glob("*.f32"))
        self.assertLessEqual(len(left), 3)
        self.assertIn(keys[4], left)
        self.assertNotIn(keys[0], left)
        self.assertIsNotNone(c.get(keys[4]))
        self.assertIsNone(c.get("inexistente"))


class DaemonTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="harumi-voice-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)

    def test_pipeline_speaks_and_caches(self):
        eng = FakeEngine()
        d = make_daemon(self.tmp, eng)
        self.addCleanup(d.shutdown)
        d.say("Oi, Harumi! Tudo bem?")
        self.assertTrue(wait_for(lambda: FakePlayer.instances and FakePlayer.instances[0].finished))
        self.assertEqual([c[0] for c in eng.calls], ["Oi, Rarumi!", "Tudo bem?"])
        p = FakePlayer.instances[0]
        lead = int(44100 * 0.15) * 4
        self.assertEqual(len(p.data), lead + 2 * 2205 * 4)
        self.assertEqual(p.data[:lead], bytes(lead))
        self.assertEqual(p.cmd[0], "aplay")
        self.assertIsNotNone(d.health()["last_ms"])
        # segunda vez: cache dinamico, sem nova sintese
        n = len(eng.calls)
        d.say("Oi, Harumi! Tudo bem?")
        self.assertTrue(wait_for(lambda: len(FakePlayer.instances) == 2 and FakePlayer.instances[1].finished))
        self.assertEqual(len(eng.calls), n)

    def test_static_whole_text_preferred(self):
        base = self.tmp
        (base / "cache-aprovado").mkdir()
        (base / "cache-aprovado" / "g.f32").write_bytes(hv.encode_hau1(tone(1000), 44100))
        (base / "cache-aprovado" / "manifest.json").write_text(
            json.dumps({"clips": [{"id": "g", "text": "Oi. Eu sou a Harumi."}]}), encoding="utf-8")
        eng = FakeEngine()
        d = make_daemon(base, eng)
        self.addCleanup(d.shutdown)
        d.say("Oi.  Eu sou a Harumi.")
        self.assertTrue(wait_for(lambda: FakePlayer.instances and FakePlayer.instances[0].finished))
        self.assertEqual(eng.calls, [])

    def test_stop_and_interrupt(self):
        eng = FakeEngine(delay=0.3)
        d = make_daemon(self.tmp, eng)
        self.addCleanup(d.shutdown)
        d.say("Primeira frase. Segunda frase. Terceira frase.")
        self.assertTrue(wait_for(lambda: d.health()["speaking"]))
        d.say("Fila A.", interrupt=False)
        d.say("Fila B.", interrupt=False)
        self.assertGreaterEqual(d.health()["queue"], 1)
        t0 = time.monotonic()
        d.stop()
        self.assertLess(time.monotonic() - t0, 0.3)
        self.assertEqual(d.health()["queue"], 0)
        self.assertTrue(wait_for(lambda: not d.health()["speaking"], 3))
        self.assertTrue(all(p.killed or not p.data for p in FakePlayer.instances))
        self.assertFalse(any(p.finished for p in FakePlayer.instances))

    def test_cache_only_mode(self):
        d = make_daemon(self.tmp, FakeEngine(ready=False))
        self.addCleanup(d.shutdown)
        h = d.health()
        self.assertEqual(h["mode"], "cache-only")
        self.assertIn("sherpa", h["error"])
        d.say("Frase sem cache.")
        self.assertTrue(wait_for(lambda: d.health()["error"] and "cache" in d.health()["error"]))
        self.assertEqual(FakePlayer.instances, [])

    def test_off_mode(self):
        d = make_daemon(self.tmp, builder=None)
        self.addCleanup(d.shutdown)
        self.assertEqual(d.health()["mode"], "off")
        d.say("Qualquer coisa.")
        time.sleep(0.2)
        self.assertEqual(FakePlayer.instances, [])
        self.assertFalse(d.health()["speaking"])

    def test_pick_player(self):
        self.assertIsNone(hv.pick_player(lambda e: None))
        self.assertIs(hv.pick_player(lambda e: "/x/" + e), hv._pw_cat)
        self.assertIs(hv.pick_player(lambda e: "/x/aplay" if e == "aplay" else None), hv._aplay)
        self.assertEqual(hv._pw_cat(44100)[0], "pw-cat")

    def test_thermal_pause_blocks_synthesis(self):
        eng = FakeEngine()
        d = make_daemon(self.tmp, eng, thermal_check=lambda: True)
        self.addCleanup(d.shutdown)
        d.say("Nao posso sintetizar agora.")
        self.assertTrue(wait_for(lambda: d.health()["error"] is not None))
        self.assertEqual(eng.calls, [])

    def test_config_steps(self):
        d = make_daemon(self.tmp)
        self.addCleanup(d.shutdown)
        self.assertEqual(d.steps, 24)
        for bad in (3, 33, "8", True, None, 8.5):
            self.assertFalse(d.set_steps(bad))
        self.assertTrue(d.set_steps(12))
        self.assertEqual(json.loads((self.tmp / "config.json").read_text()), {"steps": 12})
        d2 = make_daemon(self.tmp)
        self.addCleanup(d2.shutdown)
        self.assertEqual(d2.steps, 12)
        eng = FakeEngine()
        d3 = make_daemon(self.tmp, eng)
        self.addCleanup(d3.shutdown)
        d3.say("Teste de passos.")
        self.assertTrue(wait_for(lambda: eng.calls))
        self.assertEqual(eng.calls[0][1], 12)


class HttpTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="harumi-voice-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.eng = FakeEngine(delay=0.2)
        self.d = make_daemon(self.tmp, self.eng)
        self.srv = hv.make_server(self.d, 0)
        self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.addCleanup(self.d.shutdown)

    def call(self, method, path, body=None, raw=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        req = urllib.request.Request("http://127.0.0.1:%d%s" % (self.port, path), data=data, method=method,
                                     headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=3) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def test_bind_loopback(self):
        self.assertEqual(self.srv.server_address[0], "127.0.0.1")

    def test_health_contract(self):
        code, h = self.call("GET", "/health")
        self.assertEqual(code, 200)
        self.assertEqual(set(h), {"mode", "speaking", "queue", "last_ms", "error", "steps"})
        self.assertEqual(h["mode"], "full")
        self.assertEqual(h["steps"], 24)
        self.assertIsNone(h["last_ms"])

    def test_say_validation(self):
        for body in ({"text": ""}, {"text": "   "}, {"text": "x" * 601}, {"text": 5}, {}):
            self.assertEqual(self.call("POST", "/say", body)[0], 400)
        self.assertEqual(self.call("POST", "/say", raw=b"{nao json")[0], 400)
        code, r = self.call("POST", "/say", {"text": "x" * 600})
        self.assertEqual(code, 202)
        self.assertTrue(r["ok"])
        self.assertIsInstance(r["id"], int)

    def test_say_then_stop(self):
        code, _ = self.call("POST", "/say", {"text": "Uma. Duas. Tres. Quatro."})
        self.assertEqual(code, 202)
        self.assertTrue(wait_for(lambda: self.call("GET", "/health")[1]["speaking"]))
        self.call("POST", "/say", {"text": "Depois.", "prioridade": False})
        self.assertEqual(self.call("POST", "/stop", {}), (200, {"ok": True}))
        h = self.call("GET", "/health")[1]
        self.assertEqual(h["queue"], 0)
        self.assertTrue(wait_for(lambda: not self.call("GET", "/health")[1]["speaking"]))

    def test_config(self):
        self.assertEqual(self.call("POST", "/config", {"steps": 8})[0], 200)
        self.assertEqual(self.call("GET", "/health")[1]["steps"], 8)
        self.assertEqual(self.call("POST", "/config", {"steps": 2})[0], 400)
        self.assertEqual(self.call("POST", "/config", {"steps": 40})[0], 400)
        self.assertEqual(self.call("POST", "/config", {"steps": "8"})[0], 400)
        self.assertEqual(self.call("GET", "/nada")[0], 404)


@unittest.skipUnless((ASSET_MODEL / "voice.bin").exists(), "modelo supertonic ausente")
class RealSherpaTests(unittest.TestCase):
    def test_synth_real(self):
        try:
            import sherpa_onnx  # noqa: F401
        except ImportError:
            self.skipTest("sherpa_onnx ausente")
        eng = hv.Engine(ASSET_MODEL, threads=4)
        eng.load()
        self.assertTrue(eng.ready, eng.error)
        pcm, rate = eng.synth("Oi.", 8)
        self.assertEqual(rate, 44100)
        self.assertGreater(len(pcm), 4410)
        self.assertGreater(max(abs(x) for x in pcm), 0.01)


if __name__ == "__main__":
    unittest.main(verbosity=2)
