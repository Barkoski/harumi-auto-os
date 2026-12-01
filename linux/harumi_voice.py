"""Daemon de voz da Harumi (Linux): sintese offline Supertonic (sherpa-onnx) + cache + player de audio.

HTTP so em 127.0.0.1 (porta HARUMI_VOICE_PORT, padrao 8091):
  POST /say    {"text": str<=600, "prioridade": bool=true}  -> 202 {"ok":true,"id":n}   (prioridade=true interrompe a fala atual)
  POST /stop   -> {"ok":true}                                (para o player e limpa a fila)
  GET  /health -> {"mode":"full"|"cache-only"|"off","speaking","queue","last_ms","error","steps"}
  POST /config {"steps": 4..32}                              (persistido em <dir>/config.json)

Modos: "full" = sherpa carregado + player; "cache-only" = sem sherpa (ou ainda carregando): so fala o que esta no cache;
"off" = sem player de audio. Nenhum texto falado vai para o log (so tamanho e ms). Nenhuma excecao sai das threads.
Roda com o python do venv: <dir>/venv/bin/python linux/harumi_voice.py"""
from __future__ import annotations

import argparse
import array
import hashlib
import json
import logging
import os
import queue
import re
import shutil
import struct
import subprocess
import sys
import threading
import time
import urllib.request
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

log = logging.getLogger("harumi.voice")

DEFAULT_DIR = "/home/orangepi/.local/share/harumi/voz"
DEFAULT_PORT = 8091
MAX_TEXT = 600
MAX_BODY = 8192
SPEAKER = 2
SPEED = 1.25
SILENCE_SCALE = 0.72
DEFAULT_STEPS = 24
STEPS_MIN, STEPS_MAX = 4, 32
LEAD_SILENCE_S = 0.15
DYN_CACHE_MAX = 50 * 1024 * 1024
THERMAL_URL = "http://127.0.0.1:8765/linux/thermal"
THERMAL_TTL_S = 5.0
WARMUP_TEXT = "Oi."


# ---------------------------------------------------------------- player (linha de comando num unico lugar)
def _pw_cat(rate: int) -> list:
    # [VERIFICAR] flags com `pw-cat --help` na placa
    return ["pw-cat", "--playback", "--raw", "--format", "f32", "--rate", str(rate), "--channels", "1", "-"]


def _aplay(rate: int) -> list:
    return ["aplay", "-q", "-t", "raw", "-f", "FLOAT_LE", "-r", str(rate), "-c", "1"]


PLAYERS = (("pw-cat", _pw_cat), ("aplay", _aplay))  # ordem de preferencia


def pick_player(which=shutil.which):
    """Devolve a funcao rate->comando do primeiro player instalado, ou None."""
    for exe, builder in PLAYERS:
        if which(exe):
            return builder
    return None


class Player:
    """Processo de audio recebendo PCM float32 mono por stdin."""

    def __init__(self, cmd: list):
        self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def write(self, data: bytes) -> None:
        self.proc.stdin.write(data)
        self.proc.stdin.flush()

    def finish(self) -> None:
        try:
            self.proc.stdin.close()
        except OSError:
            pass
        try:
            self.proc.wait(timeout=60)
        except subprocess.TimeoutExpired:
            self.kill()

    def kill(self) -> None:
        try:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=0.2)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        except OSError:
            pass


# ---------------------------------------------------------------- texto
_HARUMI = re.compile(r"(?<!\w)harumi(?!\w)", re.IGNORECASE)


def for_speech(text) -> str:
    """Porta de SpeechPronunciation.forSpeech: Harumi -> Rarumi so como palavra inteira ("harumizinha" fica)."""
    if not text:
        return ""
    return _HARUMI.sub("Rarumi", text)


def normalize(text: str) -> str:
    return " ".join((text or "").split())


_ABBREV = {"etc", "dr", "dra", "sr", "sra", "km", "p.ex", "ex", "prof", "profa", "av", "min", "máx", "mín"}
_END = ".!?…"
_CLOSERS = "\"')]”’»"
_OPENERS = "\"'([“‘«"


class SentenceSplitter:
    """Porta de SentenceSplitter.java (uma instancia por resposta)."""

    def __init__(self):
        self.last = ""
        self.consumed = 0

    def feed(self, accumulated) -> list:
        out = []
        if accumulated is None:
            return out
        self.last = accumulated
        s = self.last
        n = len(s)
        i = self.consumed
        while i < n:
            c = s[i]
            if c not in _END:
                i += 1
                continue
            j = i
            while j + 1 < n and s[j + 1] in _END:
                j += 1
            k = j + 1
            while k < n and s[k] in _CLOSERS:
                k += 1
            single = j == i
            dot = i
            i = j + 1
            if k >= n or not s[k].isspace():
                continue
            if single and c == "." and not self._is_sentence_dot(s, dot):
                continue
            sentence = s[self.consumed:k].strip()
            self.consumed = k
            if any(ch.isalpha() for ch in sentence):
                out.append(sentence)
        return out

    def flush(self) -> str:
        if self.consumed >= len(self.last):
            return ""
        rest = self.last[self.consumed:].strip()
        self.consumed = len(self.last)
        return rest if any(ch.isalpha() for ch in rest) else ""

    @staticmethod
    def _is_sentence_dot(value: str, dot: int) -> bool:
        st = dot
        while st > 0 and not value[st - 1].isspace():
            st -= 1
        word = value[st:dot].lstrip(_OPENERS).lower()
        if re.fullmatch(r"\d{1,2}", word):
            return False
        return word not in _ABBREV


def split_sentences(text: str) -> list:
    sp = SentenceSplitter()
    parts = sp.feed(text)
    rest = sp.flush()
    if rest:
        parts.append(rest)
    return parts


# ---------------------------------------------------------------- PCM / cache
def decode_hau1(data: bytes):
    """b'HAU1' + '<II' (sample_rate, count) + float32 LE -> (array('f'), rate); ValueError se invalido/truncado."""
    if len(data) < 12 or data[:4] != b"HAU1":
        raise ValueError("cabecalho HAU1 invalido")
    rate, count = struct.unpack("<II", data[4:12])
    if rate < 8000 or rate > 192000 or count == 0:
        raise ValueError("HAU1 com taxa/contagem invalida")
    if len(data) != 12 + count * 4:
        raise ValueError("HAU1 truncado ou com sobra")
    a = array.array("f")
    a.frombytes(data[12:])
    if sys.byteorder == "big":
        a.byteswap()
    return a, rate


def encode_hau1(samples, rate: int) -> bytes:
    a = samples if isinstance(samples, array.array) else array.array("f", samples)
    if sys.byteorder == "big":
        a = array.array("f", a)
        a.byteswap()
    return b"HAU1" + struct.pack("<II", int(rate), len(a)) + a.tobytes()


def pcm_bytes(samples) -> bytes:
    a = samples if isinstance(samples, array.array) else array.array("f", samples)
    if sys.byteorder == "big":
        a = array.array("f", a)
        a.byteswap()
    return a.tobytes()


class StaticCache:
    """Cache aprovado: <dir>/manifest.json (clips[].id/text) + <id>.f32. Busca por texto exato normalizado."""

    def __init__(self, directory: Path):
        self.dir = Path(directory)
        self.index = {}
        try:
            manifest = json.loads((self.dir / "manifest.json").read_text(encoding="utf-8"))
            for clip in manifest.get("clips", []):
                cid, text = clip.get("id"), clip.get("text")
                if isinstance(cid, str) and isinstance(text, str) and re.fullmatch(r"[\w.-]+", cid):
                    self.index[normalize(text)] = cid
        except (OSError, ValueError, AttributeError):
            self.index = {}

    def lookup(self, text: str):
        cid = self.index.get(normalize(text))
        if not cid:
            return None
        try:
            return decode_hau1((self.dir / (cid + ".f32")).read_bytes())
        except (OSError, ValueError):
            return None


class DynamicCache:
    """Cache gerado em runtime; chave sha256(steps+sid+speed+texto); teto em bytes com descarte LRU (mtime)."""

    def __init__(self, directory: Path, max_bytes: int = DYN_CACHE_MAX):
        self.dir = Path(directory)
        self.max_bytes = max_bytes
        self.lock = threading.Lock()

    @staticmethod
    def key(steps: int, sid: int, speed: float, text: str) -> str:
        return hashlib.sha256(f"{steps}|{sid}|{speed}|{text}".encode("utf-8")).hexdigest()

    def get(self, key: str):
        path = self.dir / (key + ".f32")
        try:
            res = decode_hau1(path.read_bytes())
            os.utime(path, None)
            return res
        except (OSError, ValueError):
            return None

    def put(self, key: str, samples, rate: int) -> None:
        try:
            with self.lock:
                self.dir.mkdir(parents=True, exist_ok=True)
                tmp = self.dir / (key + ".tmp")
                tmp.write_bytes(encode_hau1(samples, rate))
                os.replace(tmp, self.dir / (key + ".f32"))
                self._trim()
        except OSError as exc:
            log.warning("cache dinamico: %s", type(exc).__name__)

    def _trim(self) -> None:
        files = []
        for p in self.dir.glob("*.f32"):
            try:
                st = p.stat()
                files.append((st.st_mtime, st.st_size, p))
            except OSError:
                pass
        total = sum(f[1] for f in files)
        for _, size, p in sorted(files):
            if total <= self.max_bytes:
                break
            try:
                p.unlink()
                total -= size
            except OSError:
                pass


# ---------------------------------------------------------------- motor de sintese
class Engine:
    """Carrega o sherpa-onnx numa thread; `ready` fica True so se tudo deu certo."""

    def __init__(self, model_dir: Path, threads: int = 4):
        self.model_dir = Path(model_dir)
        self.threads = threads
        self.ready = False
        self.error = None
        self._tts = None
        self._sherpa = None
        self._lock = threading.Lock()

    def load(self) -> None:
        try:
            import sherpa_onnx as so  # import pesado: so aqui, em thread
            m = self.model_dir
            sup = so.OfflineTtsSupertonicModelConfig(
                str(m / "duration_predictor.int8.onnx"), str(m / "text_encoder.int8.onnx"),
                str(m / "vector_estimator.int8.onnx"), str(m / "vocoder.int8.onnx"),
                str(m / "tts.json"), str(m / "unicode_indexer.bin"), str(m / "voice.bin"))
            mc = so.OfflineTtsModelConfig()
            mc.supertonic = sup
            mc.num_threads = self.threads
            mc.provider = "cpu"
            cfg = so.OfflineTtsConfig()
            cfg.model = mc
            cfg.max_num_sentences = 1
            self._tts = so.OfflineTts(cfg)
            self._sherpa = so
            self.ready = True
        except BaseException as exc:  # inclui SystemExit de libs nativas; nada escapa da thread
            self.ready = False
            self.error = "sherpa indisponivel: " + type(exc).__name__

    def synth(self, text: str, steps: int, sid: int = SPEAKER, speed: float = SPEED):
        """-> (array('f'), sample_rate). Serializado: o OfflineTts nao e reentrante."""
        with self._lock:
            g = self._sherpa.GenerationConfig()
            g.sid = sid
            g.num_steps = steps
            g.speed = speed
            g.silence_scale = SILENCE_SCALE
            g.extra = {"lang": "pt"}
            audio = self._tts.generate(text, g)
            return array.array("f", audio.samples), int(audio.sample_rate)


# ---------------------------------------------------------------- daemon
class _Item:
    def __init__(self, ident: int, text: str):
        self.id = ident
        self.text = text
        self.cancel = threading.Event()
        self.player = None


class VoiceDaemon:
    def __init__(self, base_dir, engine=None, player_builder="auto", player_factory=None, warmup_s: float = 20.0,
                 thermal_check=None, dyn_max_bytes: int = DYN_CACHE_MAX):
        self.base = Path(base_dir)
        self.engine = engine if engine is not None else Engine(self.base / "modelo")
        self.player_builder = pick_player() if player_builder == "auto" else player_builder
        self.player_factory = player_factory or (lambda cmd: Player(cmd))
        self.static = StaticCache(self.base / "cache-aprovado")
        self.dynamic = DynamicCache(self.base / "cache-dinamico", dyn_max_bytes)
        self.config_path = self.base / "config.json"
        self.warmup_s = warmup_s
        self.thermal_check = thermal_check or self._thermal_http
        self._thermal_cache = (0.0, False)
        self.steps = self._load_steps()
        self._cv = threading.Condition()
        self._queue = deque()
        self._current = None
        self._next_id = 0
        self._last_ms = None
        self._error = None
        self._stop_all = threading.Event()
        self._threads = []

    # --- config
    def _load_steps(self) -> int:
        try:
            v = json.loads(self.config_path.read_text(encoding="utf-8")).get("steps")
            if isinstance(v, int) and not isinstance(v, bool) and STEPS_MIN <= v <= STEPS_MAX:
                return v
        except (OSError, ValueError, AttributeError):
            pass
        return DEFAULT_STEPS

    def set_steps(self, value) -> bool:
        if isinstance(value, bool) or not isinstance(value, int) or not STEPS_MIN <= value <= STEPS_MAX:
            return False
        self.steps = value
        try:
            self.config_path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.config_path.with_suffix(".tmp")
            tmp.write_text(json.dumps({"steps": value}), encoding="utf-8")
            os.replace(tmp, self.config_path)
        except OSError as exc:
            self._error = "config nao gravada: " + type(exc).__name__
        return True

    # --- estado
    @property
    def mode(self) -> str:
        if self.player_builder is None:
            return "off"
        return "full" if getattr(self.engine, "ready", False) else "cache-only"

    def health(self) -> dict:
        with self._cv:
            speaking = self._current is not None
            qlen = len(self._queue)
        err = self._error or (None if getattr(self.engine, "ready", False) else getattr(self.engine, "error", None))
        if self.player_builder is None and not err:
            err = "nenhum player de audio (pw-cat/aplay)"
        return {"mode": self.mode, "speaking": speaking, "queue": qlen, "last_ms": self._last_ms,
                "error": err, "steps": self.steps}

    # --- ciclo de vida
    def start(self) -> None:
        for target in (self._worker, self._boot):
            t = threading.Thread(target=target, daemon=True)
            t.start()
            self._threads.append(t)

    def shutdown(self) -> None:
        self._stop_all.set()
        self.stop()
        with self._cv:
            self._cv.notify_all()

    def _boot(self) -> None:
        try:
            if hasattr(self.engine, "load") and not getattr(self.engine, "ready", False):
                self.engine.load()
            if not getattr(self.engine, "ready", False) or self.warmup_s < 0:
                return
            if self._stop_all.wait(self.warmup_s):
                return
            if self._idle() and not self.thermal_paused():
                t0 = time.monotonic()
                self.engine.synth(WARMUP_TEXT, self.steps)
                log.info("aquecimento: %d ms", int((time.monotonic() - t0) * 1000))
        except Exception as exc:
            self._error = "aquecimento falhou: " + type(exc).__name__

    def _idle(self) -> bool:
        with self._cv:
            return self._current is None and not self._queue

    # --- API
    def say(self, text: str, interrupt: bool = True) -> int:
        with self._cv:
            self._next_id += 1
            item = _Item(self._next_id, text)
            if interrupt:
                self._cancel_locked()
            self._queue.append(item)
            self._cv.notify_all()
            return item.id

    def stop(self) -> None:
        with self._cv:
            self._cancel_locked()

    def _cancel_locked(self) -> None:
        for it in self._queue:
            it.cancel.set()
        self._queue.clear()
        cur = self._current
        if cur is not None:
            cur.cancel.set()
            if cur.player is not None:
                cur.player.kill()

    # --- termica
    def _thermal_http(self) -> bool:
        try:
            with urllib.request.urlopen(THERMAL_URL, timeout=0.5) as r:
                return bool(json.loads(r.read().decode("utf-8")).get("paused"))
        except Exception:
            return False

    def thermal_paused(self) -> bool:
        now = time.monotonic()
        ts, val = self._thermal_cache
        if now - ts < THERMAL_TTL_S:
            return val
        try:
            val = bool(self.thermal_check())
        except Exception:
            val = False
        self._thermal_cache = (now, val)
        return val

    # --- worker
    def _worker(self) -> None:
        while not self._stop_all.is_set():
            with self._cv:
                while not self._queue and not self._stop_all.is_set():
                    self._cv.wait(0.5)
                if self._stop_all.is_set():
                    return
                item = self._queue.popleft()
                self._current = item
            try:
                self._speak(item)
            except Exception as exc:
                self._error = "falha ao falar: " + type(exc).__name__
                log.warning("falha ao falar: %s", type(exc).__name__)
            finally:
                with self._cv:
                    self._current = None

    def _segments(self, item: _Item):
        """Gera (pcm, rate) em ordem; sintetiza so se preciso e permitido."""
        text = item.text
        hit = self.static.lookup(text)
        if hit:
            yield hit
            return
        steps = self.steps
        warned = False
        for sentence in split_sentences(text):
            if item.cancel.is_set():
                return
            hit = self.static.lookup(sentence)
            if hit:
                yield hit
                continue
            spoken = for_speech(sentence)
            key = DynamicCache.key(steps, SPEAKER, SPEED, spoken)
            hit = self.dynamic.get(key)
            if hit:
                yield hit
                continue
            if not getattr(self.engine, "ready", False) or self.thermal_paused():
                if not warned:
                    self._error = "sem cache para a frase e sem sintese (modo cache-only ou pausa termica)"
                    warned = True
                continue
            t0 = time.monotonic()
            try:
                pcm, rate = self.engine.synth(spoken, steps)
            except Exception as exc:
                self._error = "sintese falhou: " + type(exc).__name__
                continue
            log.info("sintese: %d caracteres em %d ms", len(sentence), int((time.monotonic() - t0) * 1000))
            if len(pcm):
                self.dynamic.put(key, pcm, rate)
                yield pcm, rate

    def _speak(self, item: _Item) -> None:
        if self.player_builder is None or item.cancel.is_set():
            return
        t_start = time.monotonic()
        chunks = queue.Queue(maxsize=2)
        state = {"player": None, "failed": False}
        writer = threading.Thread(target=self._writer, args=(item, chunks, state), daemon=True)
        writer.start()
        first = True
        rate0 = None
        try:
            for pcm, rate in self._segments(item):
                if item.cancel.is_set():
                    break
                if rate0 is None:
                    rate0 = rate
                    if not self._open_player(item, state, rate):
                        break
                elif rate != rate0:
                    self._error = "taxa de amostragem diferente; trecho ignorado"
                    continue
                data = pcm_bytes(pcm)
                if first:
                    data = bytes(int(rate * LEAD_SILENCE_S) * 4) + data
                    self._last_ms = int((time.monotonic() - t_start) * 1000)
                    first = False
                if not self._put(item, chunks, data):
                    break
        finally:
            self._put(item, chunks, None)
            writer.join(timeout=90)

    def _open_player(self, item: _Item, state: dict, rate: int) -> bool:
        try:
            player = self.player_factory(self.player_builder(rate))
        except Exception as exc:
            self._error = "player falhou: " + type(exc).__name__
            state["failed"] = True
            return False
        with self._cv:
            if item.cancel.is_set():
                cancelled = True
            else:
                cancelled = False
                item.player = player
                state["player"] = player
        if cancelled:
            player.kill()
            return False
        return True

    @staticmethod
    def _put(item: _Item, chunks: "queue.Queue", data) -> bool:
        while True:
            try:
                chunks.put(data, timeout=0.1)
                return True
            except queue.Full:
                if item.cancel.is_set():
                    # descarta o que esta na fila para destravar o escritor e o sentinel
                    try:
                        chunks.get_nowait()
                    except queue.Empty:
                        pass
                    if data is not None:
                        return False

    def _writer(self, item: _Item, chunks: "queue.Queue", state: dict) -> None:
        player = None
        try:
            while True:
                data = chunks.get()
                if data is None:
                    break
                player = state["player"]
                if player is None or item.cancel.is_set():
                    continue
                try:
                    player.write(data)
                except (OSError, ValueError):
                    if not item.cancel.is_set():
                        self._error = "player encerrou antes do fim"
                    item.cancel.set()
            player = state["player"]
            if player is not None:
                if item.cancel.is_set():
                    player.kill()
                else:
                    player.finish()
        except Exception as exc:
            self._error = "escritor falhou: " + type(exc).__name__
        finally:
            with self._cv:
                item.player = None


# ---------------------------------------------------------------- HTTP
def make_handler(daemon: VoiceDaemon):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):  # silencia o log padrao (nada de texto falado)
            pass

        def _send(self, code: int, obj: dict) -> None:
            body = json.dumps(obj).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _json(self):
            try:
                n = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                return None
            if n < 0 or n > MAX_BODY:
                return None
            raw = self.rfile.read(n) if n else b""
            try:
                obj = json.loads(raw.decode("utf-8") or "{}")
            except (ValueError, UnicodeDecodeError):
                return None
            return obj if isinstance(obj, dict) else None

        def do_GET(self):
            try:
                if self.path.split("?")[0] == "/health":
                    self._send(200, daemon.health())
                else:
                    self._send(404, {"ok": False})
            except Exception:
                pass

        def do_POST(self):
            try:
                path = self.path.split("?")[0]
                body = self._json()
                if body is None:
                    return self._send(400, {"ok": False, "error": "corpo invalido"})
                if path == "/say":
                    text = body.get("text")
                    if not isinstance(text, str) or not text.strip() or len(text) > MAX_TEXT:
                        return self._send(400, {"ok": False, "error": "texto vazio ou maior que %d" % MAX_TEXT})
                    pri = body.get("prioridade", body.get("interromper", True))
                    return self._send(202, {"ok": True, "id": daemon.say(text.strip(), interrupt=bool(pri))})
                if path == "/stop":
                    daemon.stop()
                    return self._send(200, {"ok": True})
                if path == "/config":
                    if not daemon.set_steps(body.get("steps")):
                        return self._send(400, {"ok": False, "error": "steps deve ser inteiro entre %d e %d" % (STEPS_MIN, STEPS_MAX)})
                    return self._send(200, {"ok": True, "steps": daemon.steps})
                self._send(404, {"ok": False})
            except Exception:
                pass

    return Handler


def make_server(daemon: VoiceDaemon, port: int) -> ThreadingHTTPServer:
    srv = ThreadingHTTPServer(("127.0.0.1", port), make_handler(daemon))
    srv.daemon_threads = True
    return srv


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Daemon de voz da Harumi")
    ap.add_argument("--port", type=int, default=int(os.environ.get("HARUMI_VOICE_PORT", DEFAULT_PORT)))
    ap.add_argument("--dir", default=os.environ.get("HARUMI_VOICE_DIR", DEFAULT_DIR))
    ap.add_argument("--warmup", type=float, default=float(os.environ.get("HARUMI_VOICE_WARMUP_S", "20")),
                    help="segundos ate o aquecimento (negativo desliga)")
    args = ap.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    daemon = VoiceDaemon(args.dir, warmup_s=args.warmup)
    daemon.start()
    srv = make_server(daemon, args.port)
    log.info("voz em 127.0.0.1:%d (modo inicial %s)", args.port, daemon.mode)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        daemon.shutdown()
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
