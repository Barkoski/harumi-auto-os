"""Testes do plugin selftest ("Checar a central"). Sem a placa: python linux/tests/test_selftest.py"""
from __future__ import annotations

import csv
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

os.environ["HARUMI_TEST"] = "1"
LINUX = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LINUX))
sys.path.insert(0, str(LINUX / "plugins"))

import harumi_store  # noqa: E402

_TMP = tempfile.mkdtemp(prefix="harumi-selftest-")
harumi_store.configure(Path(_TMP) / "store")

try:
    import harumi_system  # noqa: E402,F401
except (AttributeError, ImportError):  # fora do Linux (os.getuid): usa um substituto so com o que o plugin consulta
    import types
    _fake = types.ModuleType("harumi_system")
    _fake.volume = lambda: None
    _fake.temperature_c = lambda: None
    sys.modules["harumi_system"] = _fake

import selftest  # noqa: E402

# itens que dependem de hardware externo: sem ele nunca podem ser "ok"
HARDWARE = ("cameras", "microfone", "serial", "gps", "bluetooth", "audio")


def _body(resp):
    status, mime, body = resp
    return status, mime, json.loads(body)


def _sem_hardware():
    """Simula a placa sem nenhum dispositivo ligado."""
    import harumi_system
    veh = mock.Mock()
    veh.cameras.return_value = []
    veh.microphones.return_value = []
    veh.serial_adapters.return_value = []
    veh.bluetooth.return_value = False
    gps = mock.Mock()
    gps._lock = threading.Lock()
    gps._last = None
    gps._gpsd_connected = False
    gps.STALE_S = 10
    gps.sim_on.return_value = False
    return [mock.patch.object(selftest, "_vehicle", return_value=veh), mock.patch.object(selftest, "_gps_mod", return_value=gps),
            mock.patch.object(harumi_system, "volume", return_value=None)]


class Plugin(unittest.TestCase):
    def setUp(self):
        selftest._running = False
        try:
            harumi_store.delete(selftest.KEY)
        except OSError:
            pass

    def test_carrega_pelo_load_plugins_sem_hardware(self):
        import harumi_server
        antes = (dict(harumi_server.PLUGIN_ROUTES), dict(harumi_server.PLUGIN_POST_ROUTES))
        try:
            carregados = harumi_server.load_plugins(LINUX / "plugins")
            self.assertIn("selftest.py", carregados)
            self.assertIn("/linux/selftest", harumi_server.PLUGIN_ROUTES)
            self.assertIn("/linux/selftest-run", harumi_server.PLUGIN_POST_ROUTES)
        finally:
            harumi_server.PLUGIN_ROUTES.clear()
            harumi_server.PLUGIN_ROUTES.update(antes[0])
            harumi_server.PLUGIN_POST_ROUTES.clear()
            harumi_server.PLUGIN_POST_ROUTES.update(antes[1])

    def test_get_sem_resultado_diz_nunca(self):
        st, mime, d = _body(selftest.ROUTES["/linux/selftest"]({}))
        self.assertEqual((st, mime, d["estado"]), (200, "application/json", "nunca"))

    def test_post_responde_ok_e_get_devolve_o_resultado_salvo(self):
        pats = _sem_hardware()
        for p in pats:
            p.start()
        try:
            st, _, d = _body(selftest.POST_ROUTES["/linux/selftest-run"]({}))
            self.assertEqual(st, 200)
            self.assertTrue(d["ok"])
            fim = time.time() + 25
            while time.time() < fim:
                _, _, g = _body(selftest.ROUTES["/linux/selftest"]({}))
                if g.get("estado") == "pronto" and not g["rodando"]:
                    break
                time.sleep(0.2)
            self.assertEqual(g["estado"], "pronto")
            self.assertEqual(len(g["itens"]), len(selftest.CHECKS))
        finally:
            for p in pats:
                p.stop()

    def test_nenhum_item_de_hardware_ausente_vira_ok(self):
        pats = _sem_hardware()
        for p in pats:
            p.start()
        try:
            res = selftest.run_all()
        finally:
            for p in pats:
                p.stop()
        por_id = {i["id"]: i for i in res["itens"]}
        for cid in HARDWARE:
            self.assertEqual(por_id[cid]["status"], "falta", cid)
            self.assertNotEqual(por_id[cid]["status"], "ok", cid)
        self.assertIn("GPS não ligado", por_id["gps"]["texto"])
        self.assertTrue(por_id["gps"]["o_que_fazer"])
        for i in res["itens"]:
            self.assertIn(i["status"], selftest.STATUS)
            self.assertTrue(i["texto"])

    def test_item_que_levanta_excecao_vira_erro_e_nao_derruba(self):
        def boom():
            raise RuntimeError("segredo-nao-pode-vazar")
        res = selftest.run_all([("x", "X", boom, "", 2.0), ("y", "Y", lambda: selftest._mk("ok", "bom"), "", 2.0)])
        self.assertEqual([i["status"] for i in res["itens"]], ["erro", "ok"])
        self.assertNotIn("segredo", json.dumps(res))

    def test_item_lento_estoura_o_timeout_e_o_total_e_respeitado(self):
        ev = threading.Event()
        t0 = time.monotonic()
        res = selftest.run_all([("lento", "Lento", lambda: ev.wait(30) or selftest._mk("ok", "x"), "", 0.5)], total_s=3)
        ev.set()
        self.assertLess(time.monotonic() - t0, 2.5)
        self.assertEqual(res["itens"][0]["status"], "erro")

    def test_thread_nao_duplica(self):
        ev, chamadas = threading.Event(), []

        def lento(*a, **k):
            chamadas.append(1)
            ev.wait(10)
            return {"estado": "pronto", "itens": [], "resumo": {}}
        with mock.patch.object(selftest, "run_all", lento):
            self.assertTrue(selftest.start_run())
            time.sleep(0.2)
            self.assertFalse(selftest.start_run())
            _, _, d = _body(selftest.POST_ROUTES["/linux/selftest-run"]({}))
            self.assertTrue(d["ok"])
            self.assertTrue(d["ja_rodando"])
            _, _, g = _body(selftest.ROUTES["/linux/selftest"]({}))
            self.assertTrue(g["rodando"])
            ev.set()
            fim = time.time() + 5
            while selftest._running and time.time() < fim:
                time.sleep(0.05)
        self.assertEqual(len(chamadas), 1)
        self.assertFalse(selftest._running)

    def test_codigos_h_existem_na_matriz(self):
        csv_path = LINUX.parent / "docs" / "homologacao" / "orange-pi.csv"
        with open(csv_path, encoding="utf-8", newline="") as f:
            codigos = {r["teste"] for r in csv.DictReader(f)}
        for cid, _n, _fn, codigo, _t in selftest.CHECKS:
            if codigo:
                self.assertIn(codigo, codigos, cid)

    def test_ids_unicos_e_total_cabe_no_limite(self):
        ids = [c[0] for c in selftest.CHECKS]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertLessEqual(selftest.TOTAL_S, 20)
        self.assertTrue(all(c[4] <= selftest.TOTAL_S for c in selftest.CHECKS))


if __name__ == "__main__":
    try:
        unittest.main(verbosity=2)
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
