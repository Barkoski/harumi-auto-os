"""Integracao da voz: harumi_speech, gancho em Assistant e plugin voice. Sem daemon real: python linux/tests/test_voice_integration.py"""
from __future__ import annotations

import json
import os
import queue
import socket
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

os.environ["HARUMI_TEST"] = "1"
LINUX = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LINUX))
sys.path.insert(0, str(LINUX / "plugins"))

import harumi_store  # noqa: E402

harumi_store.configure(Path(tempfile.mkdtemp(prefix="harumi-voice-")) / "store")

import harumi_assistant  # noqa: E402
import harumi_speech  # noqa: E402
import voice  # noqa: E402


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def reset():
    harumi_speech._fails = 0
    harumi_speech._open_until = 0.0
    harumi_speech._now = time.monotonic
    harumi_store.set("voice.off", False)
    try:
        while True:
            harumi_speech._q.get_nowait()
    except queue.Empty:
        pass


class Fake:
    """Daemon falso em 127.0.0.1."""
    def __init__(self):
        self.said, self.stops, self.configs = [], 0, []
        outer = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, code, obj):
                b = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

            def do_GET(self):
                self._send(200, {"mode": "full", "speaking": False, "queue": 0, "last_ms": 5, "error": None, "steps": 12})

            def do_POST(self):
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
                if self.path == "/say":
                    outer.said.append(body["text"])
                    self._send(202, {"ok": True})
                elif self.path == "/stop":
                    outer.stops += 1
                    self._send(200, {})
                elif self.path == "/config":
                    outer.configs.append(body)
                    self._send(200, {})

        self.port = free_port()
        self.srv = HTTPServer(("127.0.0.1", self.port), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def close(self):
        self.srv.shutdown()
        self.srv.server_close()


def wait_for(cond, t=2.0):
    end = time.time() + t
    while time.time() < end:
        if cond():
            return True
        time.sleep(0.02)
    return False


class DaemonAusente(unittest.TestCase):
    def setUp(self):
        os.environ["HARUMI_VOICE_PORT"] = str(free_port())  # ninguem escutando
        reset()

    def test_speak_rapido_e_run_normal(self):
        t0 = time.perf_counter()
        harumi_speech.speak("Teste de fala")
        self.assertLess(time.perf_counter() - t0, 0.05)
        msgs = []
        a = harumi_assistant.Assistant(lambda fn, *args: msgs.append((fn, args)))
        t0 = time.perf_counter()
        a._run(a.session, "que horas sao", "CLOCK", None)
        self.assertLess(time.perf_counter() - t0, 0.5)
        self.assertTrue(any(m[0] == "harumiMessage" and m[1][0] == "Harumi" for m in msgs))
        self.assertFalse(a.busy)

    def test_status_sem_daemon(self):
        st = harumi_speech.status()
        self.assertEqual(st["mode"], "off")
        self.assertTrue(st["error"])

    def test_disjuntor(self):
        clock = [1000.0]
        harumi_speech._now = lambda: clock[0]
        for _ in range(3):
            harumi_speech.speak("falha")
            self.assertTrue(wait_for(lambda: harumi_speech._q.empty()))
            time.sleep(0.1)
        self.assertTrue(wait_for(harumi_speech.breaker_open))
        self.assertFalse(harumi_speech.speak("nao entra"))
        clock[0] += 31
        self.assertFalse(harumi_speech.breaker_open())
        self.assertTrue(harumi_speech.speak("volta"))


class ComDaemon(unittest.TestCase):
    def setUp(self):
        self.f = Fake()
        os.environ["HARUMI_VOICE_PORT"] = str(self.f.port)
        reset()

    def tearDown(self):
        self.f.close()

    def run_action(self, action, data=None, question="oi"):
        msgs = []
        a = harumi_assistant.Assistant(lambda fn, *args: msgs.append((fn, args)))
        a._run(a.session, question, action, data)
        return a, msgs

    def test_resposta_final_e_falada(self):
        self.run_action("CLOCK")
        self.assertTrue(wait_for(lambda: len(self.f.said) == 1))
        self.assertLessEqual(len(self.f.said[0]), 600)

    def test_avisos_nao_sao_falados(self):
        msgs = []
        a = harumi_assistant.Assistant(lambda fn, *args: msgs.append((fn, args)))
        a.busy = True
        a.route = lambda q: ("CLOCK", None)
        a.ask("que horas sao")                      # "Aguarde ou toque em Parar..."
        a.cancel(True)                               # "Operacao interrompida..."
        a.cancel(True)                               # "Nao havia nada em andamento..."
        a.route = lambda q: (_ for _ in ()).throw(ValueError("pergunta invalida"))
        a.ask("x")                                   # mensagem de erro
        time.sleep(0.4)
        self.assertEqual(self.f.said, [])

    def test_erro_do_modelo_nao_e_falado(self):
        a = harumi_assistant.Assistant(lambda *x: None)
        a._chat = lambda sid, q: (_ for _ in ()).throw(OSError("fora do ar"))
        a._run(a.session, "conte uma historia", "CHAT", None)
        time.sleep(0.4)
        self.assertEqual(self.f.said, [])

    def test_partial_nao_e_falado(self):
        a = harumi_assistant.Assistant(lambda *x: None)
        a._chat = lambda sid, q: (a.emit("harumiPartial", "parcial"), "")[1]
        a._run(a.session, "oi", "CHAT", None)
        time.sleep(0.4)
        self.assertEqual(self.f.said, [])

    def test_voice_off(self):
        harumi_store.set("voice.off", True)
        self.run_action("CLOCK")
        self.assertFalse(harumi_speech.speak("oi"))
        time.sleep(0.4)
        self.assertEqual(self.f.said, [])

    def test_stop_em_cancel_e_ask(self):
        a = harumi_assistant.Assistant(lambda *x: None)
        a.cancel(False)
        self.assertTrue(wait_for(lambda: self.f.stops >= 1))
        n = self.f.stops
        a.route = lambda q: ("STOP", None)
        a.ask("para")
        self.assertTrue(wait_for(lambda: self.f.stops >= n + 1))

    def test_speak_injetado(self):
        got = []
        a = harumi_assistant.Assistant(lambda *x: None, speak=got.append, stop_speech=lambda: got.append("STOP"))
        a._run(a.session, "oi", "CLOCK", None)
        self.assertEqual(len(got), 1)
        a.cancel()
        self.assertEqual(got[-1], "STOP")

    def test_speak_que_estoura_nao_quebra(self):
        def boom(t):
            raise RuntimeError("x")
        a = harumi_assistant.Assistant(lambda *x: None, speak=boom)
        a._run(a.session, "oi", "CLOCK", None)
        self.assertFalse(a.busy)

    def test_texto_longo_cortado_e_rotas(self):
        harumi_speech.speak("a" * 900)
        self.assertTrue(wait_for(lambda: len(self.f.said) == 1))
        self.assertEqual(len(self.f.said[0]), 600)
        code, mime, body = voice.ROUTES["/linux/voice"]({})
        j = json.loads(body)
        self.assertEqual((code, j["mode"], j["steps"], j["off"]), (200, "full", 12, False))
        self.assertEqual(voice.POST_ROUTES["/linux/voice-say"]({"text": "Oi"})[0], 200)
        self.assertTrue(wait_for(lambda: self.f.said[-1] == "Oi"))
        self.assertEqual(voice.POST_ROUTES["/linux/voice-say"]({"text": ""})[0], 400)
        self.assertEqual(voice.POST_ROUTES["/linux/voice-say"]({"text": 5})[0], 400)
        self.assertEqual(voice.POST_ROUTES["/linux/voice-stop"]({})[0], 200)
        self.assertTrue(wait_for(lambda: self.f.stops >= 1))
        self.assertEqual(voice.POST_ROUTES["/linux/voice-config"]({"steps": 24})[0], 200)
        self.assertEqual(self.f.configs[-1], {"steps": 24})
        for bad in ({"steps": 3}, {"steps": 33}, {"steps": "8"}, {"steps": True}, {"off": "sim"}):
            self.assertEqual(voice.POST_ROUTES["/linux/voice-config"](bad)[0], 400, bad)
        self.assertEqual(voice.POST_ROUTES["/linux/voice-config"]({"off": True})[0], 200)
        self.assertTrue(harumi_store.get("voice.off"))
        j = json.loads(voice.ROUTES["/linux/voice"]({})[2])
        self.assertTrue(j["off"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
