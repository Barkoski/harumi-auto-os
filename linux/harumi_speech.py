"""Cliente da voz da Harumi (daemon harumi_voice em 127.0.0.1:8091, porta por HARUMI_VOICE_PORT).

speak(text) nunca bloqueia: o texto entra numa fila curta e uma thread propria faz o POST /say (conexao com 0,3 s de
tolerancia). Qualquer erro vira no-op. Disjuntor: 3 falhas seguidas desligam o cliente por 30 s.
harumi_store "voice.off" = True -> nao fala. O TEXTO nunca vai para log (so o tamanho)."""
from __future__ import annotations

import json
import os
import queue
import threading
import time
import urllib.request

import harumi_store

MAX_TEXT = 600
QUEUE_MAX = 4
CONNECT_S = 0.3
FAILS_MAX = 3
OFF_S = 30.0

_q: "queue.Queue" = queue.Queue(maxsize=QUEUE_MAX)
_lock = threading.Lock()
_fails = 0
_open_until = 0.0
_worker = None
_now = time.monotonic  # trocavel nos testes


def _base() -> str:
    try:
        port = int(os.environ.get("HARUMI_VOICE_PORT", "8091"))
    except ValueError:
        port = 8091
    return "http://127.0.0.1:%d" % port


def is_off() -> bool:
    try:
        return bool(harumi_store.get("voice.off", False))
    except Exception:
        return False


def breaker_open() -> bool:
    with _lock:
        return _now() < _open_until


def _fail() -> None:
    global _fails, _open_until
    with _lock:
        _fails += 1
        if _fails >= FAILS_MAX:
            _open_until = _now() + OFF_S
            _fails = 0


def _ok() -> None:
    global _fails
    with _lock:
        _fails = 0


def _call(method: str, path: str, body=None, timeout: float = CONNECT_S):
    """Devolve (status, json|None) ou levanta; quem chama trata."""
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else (b"{}" if method == "POST" else None)
    req = urllib.request.Request(_base() + path, data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read(4096)
        try:
            return r.status, json.loads(raw) if raw else None
        except ValueError:
            return r.status, None


def _loop() -> None:
    while True:
        text = _q.get()
        try:
            if is_off() or breaker_open():
                continue
            try:
                _call("POST", "/say", {"text": text})
                _ok()
            except Exception:
                _fail()
        except Exception:
            pass


def _ensure_worker() -> None:
    global _worker
    with _lock:
        if _worker is not None and _worker.is_alive():
            return
        _worker = threading.Thread(target=_loop, name="harumi-speech", daemon=True)
        _worker.start()


def speak(text) -> bool:
    """Pede a fala sem bloquear. True se o texto entrou na fila."""
    try:
        if not isinstance(text, str):
            return False
        text = text.strip()[:MAX_TEXT]
        if not text or is_off() or breaker_open():
            return False
        _ensure_worker()
        try:
            _q.put_nowait(text)
        except queue.Full:
            return False
        return True
    except Exception:
        return False


def stop() -> None:
    """Esvazia a fila e manda parar a fala atual (em thread propria: nao bloqueia quem chama)."""
    try:
        while True:
            _q.get_nowait()
    except queue.Empty:
        pass
    except Exception:
        pass
    if breaker_open():
        return

    def _go():
        try:
            _call("POST", "/stop")
        except Exception:
            pass
    try:
        threading.Thread(target=_go, name="harumi-speech-stop", daemon=True).start()
    except Exception:
        pass


def status() -> dict:
    """Estado do daemon (/health) + voice.off. Daemon fora do ar -> mode 'off' e erro curto."""
    out = {"mode": "off", "speaking": False, "queue": 0, "last_ms": None, "error": None, "steps": None,
           "off": is_off(), "breaker": breaker_open()}
    try:
        _, j = _call("GET", "/health", timeout=1.0)
        if isinstance(j, dict):
            for k in ("mode", "speaking", "queue", "last_ms", "error", "steps"):
                if k in j:
                    out[k] = j[k]
    except Exception:
        out["error"] = "daemon indisponivel"
    return out


def set_steps(steps: int) -> bool:
    try:
        _call("POST", "/config", {"steps": int(steps)}, timeout=1.0)
        return True
    except Exception:
        return False
