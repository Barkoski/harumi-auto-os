"""Regressao dos defeitos da revisao de 30/11/2026 (termico, GPS, garagem, cameras/dashcam, mapas).
Roda em qualquer maquina, sem a placa: python linux/tests/test_robustez.py
O teste do GPS (deduplicacao no navegador) precisa do Node no PATH; sem ele, e pulado."""
from __future__ import annotations

import gzip
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

os.environ["HARUMI_TEST"] = "1"  # plugins nao sobem as threads de fundo
LINUX = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LINUX))
sys.path.insert(0, str(LINUX / "plugins"))

import harumi_store  # noqa: E402

_TMP = tempfile.mkdtemp(prefix="harumi-teste-")
harumi_store.configure(Path(_TMP) / "store")

import garage  # noqa: E402
import thermal  # noqa: E402
import vehicle  # noqa: E402


def _cp(rc=0, out=""):
    return SimpleNamespace(returncode=rc, stdout=out, stderr="")


class Termico(unittest.TestCase):
    def setUp(self):
        thermal._state.update(tempC=None, paused=False, stopping=False, hot=0, cool=0, error=None, tries=0, since=0.0)
        harumi_store.delete(thermal.PAUSE_KEY)
        self.clock = [1000.0]
        self.p_now = mock.patch.object(thermal, "_now", lambda: self.clock[0])
        self.p_now.start()

    def tearDown(self):
        self.p_now.stop()

    def _fake(self, estado, stop_rc=1):
        chamadas = []

        def run(*args):
            chamadas.append(args)
            if args[0] == "is-active":
                return _cp(0, estado[0])
            if "stop" in args:
                return _cp(stop_rc)
            return _cp(0)
        return run, chamadas

    def test_stop_falhando_nao_vira_pausa_e_repete(self):
        estado = ["active"]
        run, chamadas = self._fake(estado, stop_rc=1)
        with mock.patch.object(thermal, "_systemctl", run):
            for _ in range(5):  # cinco leituras de 90 C, 10 s cada
                thermal.step(90)
                self.clock[0] += 10
        self.assertFalse(thermal._state["paused"], "nao pode anunciar 'IA pausada' sem a parada confirmada")
        self.assertTrue(thermal._state["stopping"])
        self.assertIn("stop falhou", thermal._state["error"] or "")
        stops = [c for c in chamadas if "stop" in c]
        self.assertGreaterEqual(len(stops), 2, "deve tentar de novo enquanto continua quente e ativa")

    def test_parada_confirmada_vira_pausa_persistida(self):
        estado = ["active"]
        run, _ = self._fake(estado, stop_rc=0)
        with mock.patch.object(thermal, "_systemctl", run):
            thermal.step(90)
            thermal.step(90)
            self.assertTrue(thermal._state["stopping"])
            self.assertFalse(thermal._state["paused"])
            estado[0] = "inactive"
            thermal.step(90)
        self.assertTrue(thermal._state["paused"])
        self.assertFalse(thermal._state["stopping"])
        self.assertIsNone(thermal._state["error"])
        self.assertTrue(harumi_store.get(thermal.PAUSE_KEY), "a pausa sobrevive a reinicio do servidor")

    def test_ia_parada_pelo_usuario_nao_e_assumida(self):
        run, chamadas = self._fake(["inactive"])
        with mock.patch.object(thermal, "_systemctl", run):
            for _ in range(4):
                thermal.step(95)
        self.assertFalse(thermal._state["paused"])
        self.assertFalse(thermal._state["stopping"])
        self.assertFalse([c for c in chamadas if "stop" in c])

    def test_religa_quando_esfria(self):
        thermal._state["paused"] = True
        run, chamadas = self._fake(["inactive"])
        with mock.patch.object(thermal, "_systemctl", run):
            for _ in range(3):
                thermal.step(60)
        self.assertFalse(thermal._state["paused"])
        self.assertTrue([c for c in chamadas if "start" in c])


class Garagem(unittest.TestCase):
    def setUp(self):
        for k in (garage.K_FUEL, garage.K_MAINT, garage.K_ODO):
            harumi_store.delete(k)

    def test_mesmo_milissegundo_ids_distintos_e_exclusao_unitaria(self):
        add = garage.POST_ROUTES["/linux/garage-add"]
        dele = garage.POST_ROUTES["/linux/garage-del"]
        with mock.patch.object(garage, "time", SimpleNamespace(time=lambda: 1_700_000_000.0)):  # relogio parado
            add({"tipo": "fuel", "data": "2026-11-01", "km": 100000, "litros": 40, "valor": 250, "cheio": True})
            add({"tipo": "fuel", "data": "2026-11-10", "km": 100500, "litros": 42, "valor": 260, "cheio": True})
        fuel = harumi_store.get(garage.K_FUEL)
        ids = [f["id"] for f in fuel]
        self.assertEqual(len(set(ids)), 2, ids)
        dele({"tipo": "fuel", "id": ids[0]})
        self.assertEqual([f["id"] for f in harumi_store.get(garage.K_FUEL)], [ids[1]])

    def test_ids_repetidos_antigos_sao_corrigidos_ao_carregar(self):
        harumi_store.set(garage.K_FUEL, [
            {"id": 5, "data": "2026-11-01", "km": 1000, "litros": 40.0, "valor": 200.0, "posto": "", "cheio": True},
            {"id": 5, "data": "2026-11-09", "km": 1500, "litros": 40.0, "valor": 200.0, "posto": "", "cheio": True}])
        est = garage._estado()
        ids = [f["id"] for f in est["abastecimentos"]]
        self.assertEqual(len(set(ids)), 2)
        self.assertIn(5, ids, "o primeiro preserva o id antigo")
        self.assertEqual(est["media_kml"], 12.5, "consumo continua certo depois da correcao")

    def test_lembrete_mensal_sem_data_diz_o_que_falta(self):
        v = garage.vencimentos([{"id": 1, "nome": "Óleo", "cada_meses": 6}], None, garage.date(2026, 11, 30))
        self.assertEqual(v[0]["status"], "sem_dados")
        self.assertEqual(v[0]["falta"], "data da última vez")


class Cameras(unittest.TestCase):
    def test_duas_cameras_iguais_com_papel_antigo_por_nome_ficam_ambiguas(self):
        found = [{"id": "usb:3-1", "nome": "USB Camera"}, {"id": "usb:3-2", "nome": "USB Camera"}]
        cams, roles, mudou = vehicle.assign_roles(found, {"USB Camera": "dashcam"})
        self.assertEqual([c["papel"] for c in cams], ["nenhum", "nenhum"])
        self.assertTrue(all(c["ambigua"] for c in cams))
        self.assertFalse(mudou)

    def test_nome_unico_migra_para_o_id(self):
        found = [{"id": "sn:1234:5678:A1", "nome": "Re"}, {"id": "usb:3-2", "nome": "Frente"}]
        cams, roles, mudou = vehicle.assign_roles(found, {"Re": "re"})
        self.assertTrue(mudou)
        self.assertEqual(roles, {"sn:1234:5678:A1": "re"})
        self.assertEqual(cams[0]["papel"], "re")

    def test_identidade_por_serie_e_por_porta(self):
        d = Path(_TMP) / "sys" / "3-1"
        (d / "intf").mkdir(parents=True)  # no Linux seria "3-1:1.0" (":" nao vale no Windows)
        (d / "idVendor").write_text("046d")
        (d / "idProduct").write_text("0825")
        self.assertEqual(vehicle._usb_identity(str(d / "intf")), ("usb:3-1", "3-1"))
        (d / "serial").write_text("ABC")
        self.assertEqual(vehicle._usb_identity(str(d / "intf"))[0], "sn:046d:0825:ABC")


class Dashcam(unittest.TestCase):
    def test_cota_em_bytes_reais_preserva_o_segmento_em_gravacao(self):
        MB = 1_000_000
        segs = [("a", 30 * MB), ("b", 5 * MB), ("c", 80 * MB), ("gravando", 50 * MB)]
        apagar = vehicle.plan_prune(segs, limit_bytes=100 * MB, free_bytes=10_000 * MB, min_free=0)
        self.assertEqual(apagar, ["a", "b", "c"])
        self.assertNotIn("gravando", vehicle.plan_prune(segs, 0, 0, min_free=10 ** 12))

    def test_disco_quase_cheio_apaga_mesmo_abaixo_do_limite(self):
        MB = 1_000_000
        segs = [("a", 10 * MB), ("b", 10 * MB), ("gravando", 10 * MB)]
        self.assertEqual(vehicle.plan_prune(segs, 10 ** 12, free_bytes=995 * MB, min_free=1000 * MB), ["a"])

    def test_dentro_da_cota_nao_apaga(self):
        self.assertEqual(vehicle.plan_prune([("a", 1), ("b", 1)], 10, 10, min_free=0), [])

    def test_prune_real_no_disco(self):
        pasta = Path(_TMP) / "dashcam"
        pasta.mkdir()
        for i, tam in enumerate((3000, 3000, 3000)):
            f = pasta / ("seg-%d.mp4" % i)
            f.write_bytes(b"x" * tam)
            os.utime(f, (1000 + i, 1000 + i))
        with mock.patch.object(vehicle, "DASH_DIR", pasta), mock.patch.object(vehicle, "_limit_bytes", lambda: 6500), \
                mock.patch.object(vehicle, "DASH_MIN_FREE", 0):
            vehicle.dash_prune()
        self.assertEqual(sorted(p.name for p in pasta.iterdir()), ["seg-1.mp4", "seg-2.mp4"])


class PainelDoCarro(unittest.TestCase):
    def test_resumo_nao_lista_cameras_nem_chama_pactl_nem_soma_segmentos(self):
        chamado = []
        with mock.patch.object(vehicle, "cameras", lambda: chamado.append("cameras") or []), \
                mock.patch.object(vehicle, "_list_microphones", lambda: chamado.append("pactl") or []), \
                mock.patch.object(vehicle, "_segments", lambda: chamado.append("segmentos") or []):
            r = vehicle.summary()
        self.assertEqual(chamado, [])
        self.assertTrue(r["ok"])
        self.assertNotIn("cameras", r)
        self.assertIn("dispositivos", r)
        self.assertEqual(set(r["dashcam"]), {"gravando", "erro", "desde"})
        status, _, body = vehicle._get({"resumo": "1"})
        self.assertEqual(status, 200)
        self.assertNotIn("cameras", json.loads(body))

    def test_inventario_completo_traz_tudo(self):
        with mock.patch.object(vehicle, "cameras", lambda: []), mock.patch.object(vehicle, "_list_microphones", lambda: ["mic"]):
            r = json.loads(vehicle._get({})[2])
        for k in ("cameras", "microfone", "seriais", "dispositivos"):
            self.assertIn(k, r)
        self.assertIn("usadoMB", r["dashcam"])

    def test_microfones_em_cache_e_forcado_no_inventario(self):
        n = []
        with mock.patch.object(vehicle, "_list_microphones", lambda: n.append(1) or ["a"]), \
                mock.patch.dict(vehicle._mic_cache, {"at": -1e9, "list": []}):
            vehicle.microphones(); vehicle.microphones()
            self.assertEqual(len(n), 1)
            vehicle.microphones(force=True)
            self.assertEqual(len(n), 2)

    def test_assinatura_muda_quando_um_dispositivo_entra(self):
        listas = {"/dev/serial/by-id/*": []}
        with mock.patch.object(vehicle.glob, "glob", lambda pat: list(listas.get(pat, []))):
            a = vehicle.device_signature()
            self.assertEqual(a, vehicle.device_signature())
            listas["/dev/serial/by-id/*"] = ["/dev/serial/by-id/usb-FTDI"]
            self.assertNotEqual(a, vehicle.device_signature())


class Mapas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not hasattr(os, "getuid"):  # Windows: o servidor so usa getuid ao montar o ambiente do audio
            os.getuid = lambda: 1000
        try:
            import harumi_server
        except Exception as e:  # pragma: no cover
            raise unittest.SkipTest("harumi_server nao importa nesta maquina: %r" % e)
        cls.srv = harumi_server

    def test_fila_cheia_do_sse_vira_um_unico_resync(self):
        hub = self.srv.EventHub()
        q = hub.subscribe()
        for i in range(q.maxsize + 3):
            hub.emit("harumiVolume", i)
        itens = []
        while not q.empty():
            itens.append(json.loads(q.get_nowait()))
        # os eventos velhos sao trocados por um __resync; os que chegaram depois dele continuam, em ordem
        self.assertEqual(itens[0]["fn"], "__resync")
        self.assertEqual([x["args"][0] for x in itens[1:]], [q.maxsize + 1, q.maxsize + 2])

    def test_estado_inicial_nao_finge_rede(self):
        estado = self.srv.Bridge.state(SimpleNamespace(assistant=SimpleNamespace(busy=True))) \
            if hasattr(self.srv, "Bridge") else None
        if estado is None:
            self.skipTest("classe da ponte com outro nome")
        self.assertTrue(estado["assistantBusy"])
        self.assertNotIn("Orange Pi", estado["connectivity"])

    def test_gunzip_normal_acima_do_limite_e_truncado(self):
        g = self.srv.gunzip_if_needed
        dado = b"tile" * 1000
        self.assertEqual(g(gzip.compress(dado), 10_000), dado)
        self.assertEqual(g(b"nao-gzip", 1), b"nao-gzip")
        with self.assertRaises(OSError):
            g(gzip.compress(b"\0" * 5_000_000), 1_000_000)
        with self.assertRaises(OSError):
            g(gzip.compress(dado)[:-12], 10_000)

    def test_gunzip_nao_monta_a_resposta_inteira(self):
        bomba = gzip.compress(b"\0" * 50_000_000)  # ~50 kB que viram 50 MB
        chamadas = []
        real = self.srv.zlib.decompressobj

        def espiao(*a):
            d = real(*a)
            orig = d.decompress

            class W:
                def decompress(self, buf, maxlen=0):
                    out = orig(buf, maxlen)
                    chamadas.append(len(out))
                    return out

                def __getattr__(self, n):
                    return getattr(d, n)
            return W()
        with mock.patch.object(self.srv.zlib, "decompressobj", espiao):
            with self.assertRaises(OSError):
                self.srv.gunzip_if_needed(bomba, 1_000_000)
        self.assertLessEqual(sum(chamadas), 1_000_001)

    def test_cache_concorrente_mesma_chave(self):
        cache = Path(_TMP) / "cache"
        with mock.patch.object(self.srv, "CACHE", cache), mock.patch.object(self.srv, "prune_async", lambda: None):
            dados = [bytes([i]) * 200_000 for i in range(16)]
            ts = [threading.Thread(target=self.srv.cache_write, args=("tile/1/2/3", d)) for d in dados]
            for t in ts:
                t.start()
            for t in ts:
                t.join()
            final = self.srv.cache_file("tile/1/2/3").read_bytes()
        self.assertIn(final, dados, "o leitor recebe sempre uma resposta completa")
        self.assertEqual([p.name for p in cache.iterdir() if p.name.endswith(".tmp")], [])


class GpsNavegador(unittest.TestCase):
    def test_reinicio_do_servidor_nao_descarta_a_posicao_nova(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node nao instalado")
        js = (LINUX / "modules" / "gps.js").read_text(encoding="utf-8")
        ini, fim = js.index("  function accept(fix) {"), js.index("  function apply(fix) {")
        script = ("var lastSeq = 0, lastSession = null, oldSessions = [];\n" + js[ini:fim] +
                  "\nvar r = [accept({sessao:'A',seq:100}), accept({sessao:'B',seq:1}), accept({sessao:'B',seq:2}),"
                  " accept({sessao:'A',seq:101}), accept({sessao:'B',seq:2}), accept({seq:3})];"
                  "\nconsole.log(JSON.stringify(r));")
        out = subprocess.run([node, "-e", script], capture_output=True, text=True, timeout=30)
        self.assertEqual(out.returncode, 0, out.stderr)
        # A100 ok; B1 (servidor reiniciou) ok; B2 ok; A101 atrasado da sessao velha: descarta; B2 repetido: descarta;
        # fix sem sessao (servidor antigo) segue a regra do seq
        self.assertEqual(json.loads(out.stdout), [True, True, True, False, False, True])


if __name__ == "__main__":
    try:
        unittest.main(verbosity=2)
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
