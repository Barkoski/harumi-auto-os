"""Checar a central: autoteste que o usuario dispara pelo botao em Ajustes (nunca roda sozinho nem em laco).

GET  /linux/selftest      -> ultimo resultado salvo em harumi_store ("selftest.last") ou {"estado": "nunca"}.
                             Campo "rodando" diz se ha uma checagem em andamento.
POST /linux/selftest-run  -> dispara a checagem em UMA thread (se ja estiver rodando, nao duplica) e devolve {"ok": true}.

Cada item tem timeout proprio e o total fica abaixo de TOTAL_S. Status: ok / aviso / falta / erro.
  - "falta": hardware ou servico que nao esta presente (GPS sem USB, camera ausente...). Nunca vira "ok".
  - "erro": existe mas nao funciona, ou a checagem falhou/estourou o tempo.
Cada item traz texto simples (pt-BR), "o_que_fazer" e o codigo H da matriz docs/homologacao/orange-pi.csv quando ha
correspondencia clara (codigo vazio quando nao ha). Nenhum segredo entra no resultado."""
from __future__ import annotations

import importlib.util
import json
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

import harumi_store

KEY = "selftest.last"
TOTAL_S = 18.0          # teto de tudo (o pedido e <= 20 s)
ITEM_S = 6.0            # timeout padrao de cada item
LLM_BASE = "http://127.0.0.1:8090"
LLM_CHAT = LLM_BASE + "/v1/chat/completions"   # o mesmo endpoint que harumi_assistant.py usa
GH_URL = "http://127.0.0.1:8989/health"         # porta do GraphHopper em linux/rotas/gh-config.yml
DATA = Path(os.environ.get("HARUMI_DATA", Path.home() / ".local/share/harumi"))
MBTILES = DATA / "mapas" / "brasil.mbtiles"
BUSCA = DATA / "mapas" / "busca-brasil.sqlite"
HERE = Path(__file__).resolve().parent

_lock = threading.Lock()
_running = False
_vehicle_mod = None


def _mk(status, texto, fazer=""):
    return {"status": status, "texto": texto, "o_que_fazer": fazer}


# ------------------------------------------------------------------ utilidades
def _systemctl(*args, timeout=4):
    return subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True, timeout=timeout)


def _service(unit, rotulo, opcional=False):
    try:
        st = _systemctl("is-active", unit).stdout.strip() or "unknown"
    except (OSError, subprocess.SubprocessError):
        return _mk("erro", "Não consegui perguntar ao sistema se %s está ligado." % rotulo,
                   "Reinicie a central; se repetir, avise o suporte.")
    if st == "active":
        return _mk("ok", "%s está funcionando." % rotulo)
    try:
        load = _systemctl("show", "-p", "LoadState", "--value", unit).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        load = ""
    if load == "not-found":
        if opcional:
            return _mk("aviso", "%s não está instalado (é opcional)." % rotulo, "Nada a fazer se você não usa esse recurso.")
        return _mk("falta", "%s não está instalado." % rotulo, "Rode a instalação da Harumi de novo (install.sh).")
    if st in ("failed",):
        return _mk("erro", "%s parou com falha." % rotulo, "Reinicie a central. Se repetir, avise o suporte.")
    return _mk("erro", "%s está parado (%s)." % (rotulo, st), "Reinicie a central ou ligue o serviço de novo.")


def _http(url, timeout):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.status, r.read(2048)


def _vehicle():
    """Funcoes de hardware do plugin vehicle (cameras, microfones, serial, bluetooth). Usa o modulo ja carregado pelo
    servidor; se nao houver, carrega o arquivo vizinho (sem estado proprio relevante)."""
    global _vehicle_mod
    for n in ("harumi_plugin_vehicle", "vehicle"):
        if n in sys.modules:
            return sys.modules[n]
    if _vehicle_mod is None:
        spec = importlib.util.spec_from_file_location("harumi_selftest_vehicle", HERE / "vehicle.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        _vehicle_mod = mod
    return _vehicle_mod


def _gps_mod():
    for n in ("harumi_plugin_gps", "gps"):
        if n in sys.modules:
            return sys.modules[n]
    return None


# ------------------------------------------------------------------ itens
def c_server():
    return _service("harumi-server.service", "O servidor da Harumi")


def c_kiosk():
    return _service("harumi-kiosk.service", "A tela da Harumi")


def c_llm():
    return _service("harumi-llm.service", "A IA local")


def c_routes():
    return _service("harumi-routes.service", "O serviço de rotas")


def c_spotify():
    return _service("harumi-spotify.service", "O Spotify da Harumi", opcional=True)


def c_pc():
    # [VERIFICAR] nome da unidade: o controle do PC de casa existe em tools/controle_pc.py, mas nenhuma unidade
    # systemd com este nome e criada pelo install.sh; se nao existir, o item aparece como "opcional, nao instalado".
    return _service("harumi-pc.service", "O controle do PC de casa", opcional=True)


def c_ia_saude():
    try:
        st, _ = _http(LLM_BASE + "/health", 2)
    except (OSError, ValueError):
        return _mk("erro", "A IA não responde.", "Espere um minuto (ela pode estar carregando ou pausada pelo calor). Se continuar, reinicie a central.")
    if st == 200:
        return _mk("ok", "A IA está pronta.")
    return _mk("aviso", "A IA respondeu, mas ainda não está pronta.", "Espere um minuto e confira de novo.")


def c_ia_gerar():
    """Geracao minima (4 tokens) pelo mesmo endpoint do assistente. So tenta se o /health respondeu."""
    try:
        _http(LLM_BASE + "/health", 2)
    except (OSError, ValueError):
        return _mk("falta", "Não testei a resposta da IA porque ela não está no ar.", "Resolva primeiro o item anterior (IA).")
    body = json.dumps({"messages": [{"role": "user", "content": "Responda só: ok"}], "max_tokens": 4, "temperature": 0,
                       "stream": False, "chat_template_kwargs": {"enable_thinking": False}}).encode()
    req = urllib.request.Request(LLM_CHAT, data=body, headers={"Content-Type": "application/json"})
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=11) as r:
            data = json.loads(r.read(65536))
        txt = (data["choices"][0]["message"].get("content") or "").strip()
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return _mk("erro", "A IA está no ar, mas não conseguiu responder.", "Reinicie a IA (ou a central) e tente de novo.")
    dt = time.monotonic() - t0
    if not txt:
        return _mk("aviso", "A IA respondeu vazio.", "Tente de novo; se repetir, reinicie a IA.")
    if dt > 8:
        return _mk("aviso", "A IA respondeu, mas devagar (%d s)." % round(dt), "Pode estar quente ou ocupada; espere esfriar.")
    return _mk("ok", "A IA respondeu em %.1f s." % dt)


def c_graphhopper():
    try:
        st, _ = _http(GH_URL, 3)
    except (OSError, ValueError):
        return _mk("erro", "A rota offline não responde.", "Reinicie a central; a rota offline leva alguns instantes para carregar.")
    if st == 200:
        return _mk("ok", "A rota offline está pronta.")
    return _mk("aviso", "A rota offline respondeu de forma estranha.", "Espere um minuto e confira de novo.")


def _sqlite_ok(path):
    if not path.is_file() or path.stat().st_size <= 0:
        return None
    try:
        db = sqlite3.connect("file:%s?mode=ro" % path.as_posix(), uri=True, timeout=2)
        try:
            db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone()
        finally:
            db.close()
        return True
    except sqlite3.Error:
        return False


def c_mbtiles():
    r = _sqlite_ok(MBTILES)
    if r is None:
        return _mk("falta", "O mapa do Brasil não está no aparelho.", "Copie o arquivo brasil.mbtiles para a pasta de mapas da Harumi.")
    if r is False:
        return _mk("erro", "O arquivo do mapa não abre (pode estar incompleto).", "Copie o arquivo brasil.mbtiles de novo.")
    return _mk("ok", "O mapa do Brasil está no aparelho.")


def c_busca():
    r = _sqlite_ok(BUSCA)
    if r is None:
        return _mk("falta", "O índice de busca de endereços não está no aparelho.", "Copie o arquivo busca-brasil.sqlite para a pasta de mapas.")
    if r is False:
        return _mk("erro", "O índice de busca não abre (pode estar incompleto).", "Copie o arquivo busca-brasil.sqlite de novo.")
    return _mk("ok", "A busca de endereços offline está pronta.")


def c_disco():
    try:
        base = DATA if DATA.exists() else Path.home()
        free = shutil.disk_usage(str(base)).free / 1e9
    except OSError:
        return _mk("erro", "Não consegui ler o espaço do disco.", "Reinicie a central.")
    if free < 2:
        return _mk("erro", "O disco está quase cheio (%.1f GB livres)." % free, "Apague gravações antigas da dashcam ou arquivos que não usa.")
    if free < 5:
        return _mk("aviso", "Pouco espaço no disco (%.1f GB livres)." % free, "Libere espaço em breve.")
    return _mk("ok", "O disco tem %.0f GB livres." % free)


def c_ram():
    try:
        kb = None
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith("MemAvailable:"):
                kb = int(line.split()[1])
                break
        if kb is None:
            raise ValueError
    except (OSError, ValueError, IndexError):
        return _mk("aviso", "Não consegui ler a memória.", "Nada a fazer agora.")
    mb = kb / 1024
    if mb < 300:
        return _mk("erro", "Memória quase acabando (%d MB livres)." % mb, "Feche apps que não está usando ou reinicie a central.")
    if mb < 700:
        return _mk("aviso", "Pouca memória livre (%d MB)." % mb, "Feche apps que não está usando.")
    return _mk("ok", "Memória com folga (%d MB livres)." % mb)


def c_temperatura():
    import harumi_system
    t = harumi_system.temperature_c()
    if t is None:
        return _mk("falta", "Não encontrei o sensor de temperatura.", "Sem ação; avise o suporte se isso for novo.")
    if t > 85:
        return _mk("erro", "A placa está muito quente (%d °C)." % t, "Estacione na sombra e deixe ventilar; a IA pode pausar sozinha.")
    if t > 75:
        return _mk("aviso", "A placa está esquentando (%d °C)." % t, "Evite sol direto no painel.")
    return _mk("ok", "Temperatura boa (%d °C)." % t)


def c_internet():
    for host in ("1.1.1.1", "tiles.openfreemap.org"):
        try:
            with socket.create_connection((host, 443), timeout=3):
                return _mk("ok", "A internet está funcionando.")
        except OSError:
            pass
    return _mk("aviso", "Sem internet agora.", "Mapa, busca e rota seguem offline; confira o celular/4G se precisar da internet.")


def c_audio():
    import harumi_system
    v = harumi_system.volume()
    if v is None:
        return _mk("falta", "Não achei a saída de som.", "Confira o cabo P2 entre a placa e o som do carro e reinicie a central.")
    if v.get("muted") or v.get("percent") == 0:
        return _mk("aviso", "A saída de som existe, mas está no mudo.", "Aumente o volume.")
    return _mk("ok", "A saída de som está ligada (volume %s%%)." % v.get("percent"))


def c_ffmpeg():
    if shutil.which("ffmpeg"):
        return _mk("ok", "O gravador de vídeo (ffmpeg) está instalado.")
    return _mk("falta", "O gravador de vídeo (ffmpeg) não está instalado.", "Instale o ffmpeg (sudo apt install ffmpeg) para a dashcam funcionar.")


def c_cameras():
    cams = _vehicle().cameras()
    if not cams:
        return _mk("falta", "Nenhuma câmera ligada.", "Ligue a câmera numa porta USB.")
    return _mk("ok", "%d câmera(s) ligada(s)." % len(cams))


def c_microfone():
    mics = _vehicle().microphones(force=True)
    if not mics:
        return _mk("falta", "Nenhum microfone ligado.", "Ligue o microfone USB e confira se o sistema de som está ativo.")
    return _mk("ok", "Microfone encontrado.")


def c_serial():
    ad = _vehicle().serial_adapters()
    if not ad:
        return _mk("falta", "Cabo do diagnóstico (adaptador serial) não ligado.", "Ligue o cabo do diagnóstico numa porta USB.")
    return _mk("ok", "%d adaptador(es) serial ligado(s)." % len(ad))


def c_gps():
    g = _gps_mod()
    if g is None:
        try:
            port = int(os.environ.get("HARUMI_PORT", "8765"))
            _, raw = _http("http://127.0.0.1:%d/linux/gps" % port, 2)
            d = json.loads(raw)
        except (OSError, ValueError):
            return _mk("erro", "Não consegui consultar o GPS.", "Reinicie a central.")
        conectado, fonte, idade, sim = d.get("gpsd"), d.get("fonte"), d.get("idade"), d.get("sim")
    else:
        with g._lock:
            fix = dict(g._last) if g._last else None
        conectado = g._gpsd_connected
        idade = round(time.time() - fix["t"], 1) if fix else None
        fonte = fix["fonte"] if fix is not None and idade is not None and idade <= g.STALE_S else None
        sim = g.sim_on()
    if fonte and fonte != "simulacao":
        return _mk("ok", "O GPS tem posição.")
    if sim:
        return _mk("aviso", "O simulador de GPS está ligado (não é GPS de verdade).", "Desligue o simulador em Ajustes para usar o GPS real.")
    if not conectado:
        return _mk("falta", "GPS não ligado.", "Ligue o GPS numa porta USB e reinicie a central.")
    return _mk("aviso", "O GPS está ligado, mas sem sinal de satélite.", "Deixe o GPS com visão do céu (perto do para-brisa) e espere alguns minutos.")


def c_bluetooth():
    if _vehicle().bluetooth():
        return _mk("ok", "O Bluetooth está presente.")
    return _mk("falta", "Bluetooth não encontrado.", "Ligue um adaptador Bluetooth numa porta USB.")


# (id, nome, funcao, codigo H, timeout em s). Codigos conferidos em docs/homologacao/orange-pi.csv;
# "" = sem teste correspondente na matriz.
CHECKS = [
    ("srv-server", "Servidor da Harumi", c_server, "", ITEM_S),
    ("srv-kiosk", "Tela da Harumi", c_kiosk, "H24", ITEM_S),
    ("srv-llm", "Serviço da IA", c_llm, "H27", ITEM_S),
    ("srv-routes", "Serviço de rotas", c_routes, "H12", ITEM_S),
    ("srv-spotify", "Spotify", c_spotify, "H16", ITEM_S),
    ("srv-pc", "Controle do PC de casa", c_pc, "", ITEM_S),
    ("ia-saude", "IA pronta", c_ia_saude, "H27", ITEM_S),
    ("ia-gerar", "IA responde", c_ia_gerar, "H27", 13.0),
    ("rota-local", "Rota offline", c_graphhopper, "H12", ITEM_S),
    ("mapa", "Mapa do Brasil", c_mbtiles, "H12", ITEM_S),
    ("busca", "Busca de endereços", c_busca, "H12", ITEM_S),
    ("disco", "Disco", c_disco, "", ITEM_S),
    ("ram", "Memória", c_ram, "", ITEM_S),
    ("temperatura", "Temperatura", c_temperatura, "H05", ITEM_S),
    ("internet", "Internet", c_internet, "H11", ITEM_S),
    ("audio", "Saída de som", c_audio, "H08", ITEM_S),
    ("ffmpeg", "Gravador de vídeo", c_ffmpeg, "H22", ITEM_S),
    ("cameras", "Câmeras", c_cameras, "H18", ITEM_S),
    ("microfone", "Microfone", c_microfone, "H09", ITEM_S),
    ("serial", "Cabo de diagnóstico", c_serial, "H20", ITEM_S),
    ("gps", "GPS", c_gps, "H10", ITEM_S),
    ("bluetooth", "Bluetooth", c_bluetooth, "", ITEM_S),
]

STATUS = ("ok", "aviso", "falta", "erro")


def _run_one(check, box):
    cid, nome, fn, codigo, _t = check
    t0 = time.monotonic()
    try:
        r = fn()
        if not isinstance(r, dict) or r.get("status") not in STATUS:
            raise ValueError("resultado invalido")
    except Exception:  # item nunca derruba a checagem
        r = _mk("erro", "A checagem deste item falhou.", "Tente de novo; se repetir, avise o suporte.")
    box["r"] = r
    box["ms"] = round((time.monotonic() - t0) * 1000)


def run_all(checks=None, total_s=None) -> dict:
    """Roda todos os itens em paralelo, cada um com seu timeout, respeitando o teto total. Nunca levanta excecao."""
    checks = CHECKS if checks is None else checks
    total = TOTAL_S if total_s is None else total_s
    start = time.monotonic()
    t_ini = time.time()
    runs = []
    for c in checks:
        box = {}
        th = threading.Thread(target=_run_one, args=(c, box), name="selftest-" + c[0], daemon=True)
        th.start()
        runs.append((c, box, th, start + min(c[4], total)))
    itens = []
    for c, box, th, limit in runs:
        th.join(max(0.0, min(limit, start + total) - time.monotonic()))
        cid, nome, _fn, codigo, _t = c
        if th.is_alive() or "r" not in box:
            r = _mk("erro", "Demorou demais para responder.", "Tente de novo; se repetir, reinicie a central.")
            ms = round((time.monotonic() - start) * 1000)
        else:
            r, ms = box["r"], box["ms"]
        itens.append({"id": cid, "nome": nome, "status": r["status"], "texto": r["texto"],
                      "o_que_fazer": r.get("o_que_fazer", ""), "codigo": codigo, "ms": ms})
    resumo = {s: sum(1 for i in itens if i["status"] == s) for s in STATUS}
    return {"estado": "pronto", "inicio": int(t_ini), "fim": int(time.time()),
            "duracao_s": round(time.monotonic() - start, 1), "resumo": resumo, "itens": itens}


def _worker():
    global _running
    try:
        res = run_all()
        try:
            harumi_store.set(KEY, res)
        except (OSError, ValueError):
            pass  # sem disco: o resultado se perde, o botao pode ser tocado de novo
    except Exception:
        pass
    finally:
        with _lock:
            _running = False


def start_run() -> bool:
    """Dispara a checagem; False se ja havia uma rodando (nao duplica)."""
    global _running
    with _lock:
        if _running:
            return False
        _running = True
    threading.Thread(target=_worker, name="harumi-selftest", daemon=True).start()
    return True


def _json(status, obj):
    return status, "application/json", json.dumps(obj, ensure_ascii=False).encode()


def _get(query):
    last = harumi_store.get(KEY, None)
    out = dict(last) if isinstance(last, dict) and last.get("itens") is not None else {"estado": "nunca"}
    with _lock:
        out["rodando"] = _running
    return _json(200, out)


def _post_run(data):
    started = start_run()
    return _json(200, {"ok": True, "rodando": True, "ja_rodando": not started})


ROUTES = {"/linux/selftest": _get}
POST_ROUTES = {"/linux/selftest-run": _post_run}
