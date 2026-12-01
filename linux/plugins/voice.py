"""Voz da Harumi: ponte entre a pagina e o daemon harumi_voice (via harumi_speech).

GET  /linux/voice         -> {ok, mode, speaking, queue, last_ms, error, steps, off}
POST /linux/voice-say     {"text": "..."}  (ate 600 caracteres) -> {ok, queued}
POST /linux/voice-stop    -> {ok}
POST /linux/voice-config  {"off": bool} e/ou {"steps": 4..32} (repassa ao daemon; guarda em harumi_store "voice.steps")
O texto falado nunca e registrado em log."""
from __future__ import annotations

import json

import harumi_speech
import harumi_store

STEPS_MIN, STEPS_MAX = 4, 32


def _json(code, obj):
    return code, "application/json", json.dumps(obj, ensure_ascii=False).encode()


def _get(query):
    st = harumi_speech.status()
    st["ok"] = True
    if st.get("steps") is None:
        saved = harumi_store.get("voice.steps", None)
        if isinstance(saved, int) and not isinstance(saved, bool):
            st["steps"] = saved
    return _json(200, st)


def _say(data):
    text = data.get("text")
    if not isinstance(text, str) or not text.strip():
        return _json(400, {"ok": False, "erro": "texto vazio"})
    return _json(200, {"ok": True, "queued": harumi_speech.speak(text)})


def _stop(data):
    harumi_speech.stop()
    return _json(200, {"ok": True})


def _config(data):
    out = {"ok": True}
    if "off" in data:
        if not isinstance(data["off"], bool):
            return _json(400, {"ok": False, "erro": "off deve ser verdadeiro ou falso"})
        harumi_store.set("voice.off", data["off"])
        if data["off"]:
            harumi_speech.stop()
        out["off"] = data["off"]
    if "steps" in data:
        s = data["steps"]
        if not isinstance(s, int) or isinstance(s, bool) or not (STEPS_MIN <= s <= STEPS_MAX):
            return _json(400, {"ok": False, "erro": "steps entre %d e %d" % (STEPS_MIN, STEPS_MAX)})
        harumi_store.set("voice.steps", s)
        out["steps"] = s
        out["aplicado"] = harumi_speech.set_steps(s)
    return _json(200, out)


ROUTES = {"/linux/voice": _get}
POST_ROUTES = {"/linux/voice-say": _say, "/linux/voice-stop": _stop, "/linux/voice-config": _config}
