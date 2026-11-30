"""Politica termica: pausa a IA local (harumi-llm) quando a placa esquenta e religa quando esfria.

Le a temperatura a cada 10 s (harumi_system.temperature_c, a maior zona termica). Acima de HI (padrao 88 C; antes 80) por
2 leituras seguidas: pede `systemctl --user --no-block stop harumi-llm` e so marca "paused" quando o systemctl confirmar
que o servico parou; sem confirmacao em RETRY_S, pede de novo (o erro aparece no painel). A pausa fica gravada em
harumi_store ("thermal.paused") e sobrevive a reinicio do servidor. Abaixo de LO (padrao 70 C) por 3 leituras seguidas:
`systemctl --user start harumi-llm`, mas SO se foi esta politica que a parou (IA parada pelo usuario nao e religada).
Limites em harumi_store: "thermal.hi" e "thermal.lo" (invalidos ou hi <= lo -> padroes).
GET /linux/thermal -> {tempC, paused, stopping, hi, lo, service, error}."""
from __future__ import annotations

import json
import os
import subprocess
import threading
import time

import harumi_store

try:
    import harumi_system
except Exception:  # pragma: no cover - fora da placa
    harumi_system = None

SERVICE = "harumi-llm.service"
INTERVAL = 10
HI_DEFAULT, LO_DEFAULT = 88, 70  # 88: ultima defesa; o harumi-cpufreq (root) segura antes baixando a frequencia
HI_READS, LO_READS = 2, 3

RETRY_S = 30          # sem confirmacao da parada, pede de novo depois disso
MAX_TRIES = 5         # depois disso continua tentando, mas o painel mostra a falha
PAUSE_KEY = "thermal.paused"  # sobrevive a reinicio do servidor: a IA parada por calor volta quando esfriar

_state = {"tempC": None, "paused": bool(harumi_store.get(PAUSE_KEY, False)), "stopping": False, "hot": 0, "cool": 0,
          "error": None, "tries": 0, "since": 0.0}
_lock = threading.Lock()
_started = False
_now = time.monotonic  # trocavel nos testes


def limits() -> tuple:
    hi, lo = harumi_store.get("thermal.hi", HI_DEFAULT), harumi_store.get("thermal.lo", LO_DEFAULT)
    ok = all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in (hi, lo))
    if not ok or not (50 <= lo < hi <= 100):
        return HI_DEFAULT, LO_DEFAULT
    return hi, lo


def read_temp():
    if harumi_system is not None:
        return harumi_system.temperature_c()
    return None


def _systemctl(*args) -> subprocess.CompletedProcess:
    return subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True, timeout=20)


def _service_state() -> str:
    """'active', 'inactive', 'deactivating', 'failed'... ou 'unknown' se o systemctl nao respondeu."""
    try:
        return _systemctl("is-active", SERVICE).stdout.strip() or "unknown"
    except (OSError, subprocess.SubprocessError):
        return "unknown"


def _active() -> bool:
    return _service_state() == "active"


def _set_paused(value: bool) -> None:
    _state["paused"] = value
    try:
        harumi_store.set(PAUSE_KEY, value)
    except (OSError, ValueError):
        pass  # sem disco: a pausa so vale ate reiniciar


def _request_stop() -> None:
    """Pede a parada sem esperar (--no-block): em 20/11/2026 o stop demorou mais que o timeout no meio de uma resposta
    longa. A pausa SO e registrada depois que o systemctl confirmar que o servico parou (_confirm_stop)."""
    _state["stopping"] = True
    _state["tries"] += 1
    _state["since"] = _now()
    try:
        r = _systemctl("--no-block", "stop", SERVICE)
        if r.returncode != 0:
            _state["error"] = "stop falhou (tentativa %d)" % _state["tries"]
    except (OSError, subprocess.SubprocessError) as e:
        _state["error"] = "stop: %s (tentativa %d)" % (type(e).__name__, _state["tries"])


def _confirm_stop() -> None:
    st = _service_state()
    if st in ("inactive", "failed"):
        _set_paused(True)
        _state.update(stopping=False, tries=0, error=None)
    elif st == "unknown":
        _state["error"] = "nao consegui confirmar a parada da IA"
    elif _now() - _state["since"] >= RETRY_S:  # ainda ativa (ou parando ha tempo demais): pede de novo
        if _state["tries"] >= MAX_TRIES:
            _state["error"] = "a IA nao parou apos %d tentativas" % _state["tries"]
        _request_stop()


def step(temp) -> None:
    """Uma leitura da politica (separada do laco para poder ser testada)."""
    hi, lo = limits()
    with _lock:
        _state["tempC"] = temp
        if _state["stopping"]:
            _confirm_stop()  # confirma (ou repete) a parada mesmo que a temperatura tenha caido no meio
        if temp is None:
            _state["hot"] = _state["cool"] = 0
            return
        _state["hot"] = _state["hot"] + 1 if temp > hi else 0
        _state["cool"] = _state["cool"] + 1 if temp < lo else 0
        if not _state["paused"] and not _state["stopping"] and _state["hot"] >= HI_READS:
            if _active():  # so pausa a IA que estava ligada; parada pelo usuario fica como esta
                _request_stop()
            _state["hot"] = 0
        elif _state["paused"] and _state["cool"] >= LO_READS:
            if _active():  # alguem ja religou
                _set_paused(False)
                _state["error"] = None
            else:
                try:
                    r = _systemctl("--no-block", "start", SERVICE)
                    ok = r.returncode == 0
                except (OSError, subprocess.SubprocessError):
                    ok = False
                if ok:
                    _set_paused(False)
                    _state["error"] = None
                else:
                    _state["error"] = "start falhou"
            _state["cool"] = 0


def _loop() -> None:
    while True:
        try:
            step(read_temp())
        except Exception as e:  # o laco nunca morre
            with _lock:
                _state["error"] = type(e).__name__
        time.sleep(INTERVAL)


def _get(query):
    hi, lo = limits()
    with _lock:
        out = {"ok": True, "tempC": _state["tempC"], "paused": _state["paused"], "stopping": _state["stopping"],
               "hi": hi, "lo": lo, "service": SERVICE, "error": _state["error"]}
    return 200, "application/json", json.dumps(out).encode()


def _start() -> None:
    global _started
    if not _started:
        _started = True
        threading.Thread(target=_loop, name="harumi-thermal", daemon=True).start()


if os.environ.get("HARUMI_TEST") != "1":  # nos testes a politica e chamada a mao, sem o laco
    _start()

ROUTES = {"/linux/thermal": _get}
