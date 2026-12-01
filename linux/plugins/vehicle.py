"""Modulos do carro: detecta o hardware que existe de fato na placa e devolve o estado de cada um.

Nada aqui inventa leitura: sem o hardware, o valor e None e o estado diz o que falta instalar.
  - motor (SSM1 da ECU Subaru): adaptador USB-serial em /dev/serial/by-id. A leitura do protocolo ainda nao esta
    implementada; os enderecos de memoria da ECU do EJ18 1993 precisam ser conferidos no carro [VERIFICAR].
  - bateria: medidor INA219/INA226/ADS1115 no I2C com driver do kernel (hwmon: in*_input em mV).
  - pneus (TPMS Bluetooth): exige adaptador Bluetooth; o protocolo depende do modelo do sensor [VERIFICAR modelo].
  - cameras USB (re, 360, dashcam): /sys/class/video4linux, so dispositivos USB; o papel de cada uma e escolhido na tela
    e salvo pelo id estavel (numero de serie ou porta USB), nao pelo nome.
  - dashcam: grava com ffmpeg em segmentos de 60 s; a cota e em bytes reais (apaga os mais antigos e deixa 1 GB
    livre no disco), so local, so quando ligada.
  - microfone: fontes do PipeWire/PulseAudio que nao sao "monitor".
  - proximidade (radar/lidar): porta serial configurada; protocolo depende do sensor [VERIFICAR modelo].
GET /linux/vehicle -> inventario completo; GET /linux/vehicle?resumo=1 -> resumo leve do painel lateral.  POST /linux/vehicle-set {chave, valor} (papel de camera, porta) e
/linux/vehicle-dashcam {on}.
"""
from __future__ import annotations

import glob
import json
import os
import shutil
import subprocess
import threading
import time
import zlib
from pathlib import Path

import harumi_store

DASH_DIR = Path(os.environ.get("HARUMI_DATA", str(Path.home() / ".local/share/harumi"))) / "dashcam"
DASH_SEG_S = 60
_dash = {"proc": None, "dev": None, "erro": None, "inicio": None}
_lock = threading.Lock()
ROLES = ("re", "360", "dashcam", "nenhum")


def _read(p, default=""):
    try:
        return Path(p).read_text(encoding="utf-8", errors="replace").strip()
    except OSError:
        return default


def serial_adapters() -> list:
    out = []
    for p in sorted(glob.glob("/dev/serial/by-id/*")):
        out.append({"id": os.path.basename(p), "dev": os.path.realpath(p)})
    return out


def _usb_identity(usbdev: str) -> tuple:
    """(id estavel, porta fisica) de uma camera USB. usbdev e a pasta da interface (ex. .../usb3/3-1/3-1:1.0).
    Com numero de serie: "sn:<vid>:<pid>:<serie>" (segue a camera em qualquer porta). Sem serie (comum em camera
    barata): "usb:<porta>" (ex. usb:3-1.2), que so fica estavel se cada camera ficar sempre na mesma porta."""
    dev = usbdev if os.path.exists(os.path.join(usbdev, "idVendor")) else os.path.dirname(usbdev)
    port = os.path.basename(dev)
    serie = _read(os.path.join(dev, "serial"))
    if serie:
        return "sn:%s:%s:%s" % (_read(os.path.join(dev, "idVendor")), _read(os.path.join(dev, "idProduct")), serie[:40]), port
    return "usb:" + port, port


def _is_cam_id(k) -> bool:
    return isinstance(k, str) and (k.startswith("sn:") or k.startswith("usb:"))


def assign_roles(found: list, roles: dict) -> tuple:
    """Da o papel a cada camera encontrada ([{id, nome, ...}]) a partir do que esta salvo.
    Papeis antigos eram salvos pelo NOME (duas cameras do mesmo modelo tem o mesmo nome e recebiam o mesmo papel).
    Chave antiga por nome so e migrada para o id se UMA unica camera tiver aquele nome; se houver mais de uma, elas
    ficam sem papel e marcadas "ambigua" para a tela pedir a escolha. Devolve (cameras, roles, mudou)."""
    roles = dict(roles or {})
    mudou = False
    for k in [k for k in roles if not _is_cam_id(k)]:
        donos = [c for c in found if c["nome"] == k]
        if len(donos) == 1 and donos[0]["id"] not in roles:
            roles[donos[0]["id"]] = roles.pop(k)
            mudou = True
        elif len(donos) > 1:
            for c in donos:
                c["ambigua"] = True
    for c in found:
        c["papel"] = roles.get(c["id"], "nenhum")
        c.setdefault("ambigua", False)
    return found, roles, mudou


def cameras() -> list:
    """Cameras USB (descarta decodificadores e ISP internos do RK3588, que nao sao USB)."""
    found, seen = [], set()
    for d in sorted(glob.glob("/sys/class/video4linux/video*")):
        real = os.path.realpath(d)
        if "/usb" not in real:
            continue
        name = _read(os.path.join(d, "name"), "camera")
        usbdev = real.split("/video4linux/")[0]
        if usbdev in seen:  # uma camera USB costuma criar 2 nos (video + metadados): fica com o primeiro
            continue
        seen.add(usbdev)
        cid, port = _usb_identity(usbdev)
        found.append({"id": cid, "porta": port, "dev": "/dev/" + os.path.basename(d), "nome": name[:60]})
    roles = harumi_store.get("vehicle.cam_roles", {}) or {}
    found, roles, mudou = assign_roles(found, roles)
    if mudou:
        harumi_store.set("vehicle.cam_roles", roles)
    return found


def battery() -> dict:
    for h in sorted(glob.glob("/sys/class/hwmon/hwmon*")):
        name = _read(os.path.join(h, "name"))
        if not any(k in name for k in ("ina2", "ina3", "ads1", "ads7")):
            continue
        # INA2xx: in1 = tensao do barramento (mV). ADS1x15: canal escolhido em vehicle.bat_channel e divisor em
        # vehicle.bat_div (o divisor resistivo e montado por voce; sem ele o ADS nao aguenta 12 V).
        chan = harumi_store.get("vehicle.bat_channel", "in1_input" if name.startswith("ina") else "in4_input")
        div = harumi_store.get("vehicle.bat_div", 1.0)
        raw = _read(os.path.join(h, str(chan)))
        try:
            v = int(raw) / 1000.0 * float(div)
        except (ValueError, TypeError):
            return {"estado": "erro", "sensor": name, "volts": None, "detalhe": "leitura invalida em " + str(chan)}
        estado = "ok" if 12.2 <= v <= 14.8 else ("baixa" if v < 12.2 else "alta")
        return {"estado": estado, "sensor": name, "volts": round(v, 2)}
    return {"estado": "nao_instalado", "sensor": None, "volts": None}


def bluetooth() -> bool:
    return bool(glob.glob("/sys/class/bluetooth/hci*"))


MIC_TTL_S = 30
_mic_cache = {"at": -1e9, "list": []}


def microphones(force: bool = False) -> list:
    """Fontes de audio (sem os "monitor"). O pactl custa um processo novo a cada chamada: guarda o resultado por
    MIC_TTL_S segundos; o inventario completo (aba do carro aberta) pede force=True."""
    now = time.monotonic()
    if not force and now - _mic_cache["at"] < MIC_TTL_S:
        return list(_mic_cache["list"])
    out = _list_microphones()
    _mic_cache.update(at=now, list=out)
    return list(out)


def _list_microphones() -> list:
    try:
        r = subprocess.run(["pactl", "list", "short", "sources"], capture_output=True, text=True, timeout=4)
    except (OSError, subprocess.SubprocessError):
        return []
    out = []
    for line in r.stdout.splitlines():
        parts = line.split("\t")
        if len(parts) > 1 and ".monitor" not in parts[1]:
            out.append(parts[1][:80])
    return out


DASH_MIN_FREE = 1_000_000_000  # deixa pelo menos 1 GB livre no disco, alem do limite da dashcam
DASH_CHECK_S = 15


def _segments() -> list:
    """Segmentos da dashcam do mais antigo para o mais novo (pela data de modificacao): [(arquivo, bytes)]."""
    if not DASH_DIR.is_dir():
        return []
    out = []
    for f in DASH_DIR.glob("seg*.mp4"):
        try:
            st = f.stat()
        except OSError:
            continue
        out.append((st.st_mtime, f.name, st.st_size, f))
    out.sort()
    return [(f, size) for _, _, size, f in out]


def plan_prune(segs: list, limit_bytes: int, free_bytes: int, min_free: int = DASH_MIN_FREE) -> list:
    """Quais segmentos apagar (os mais antigos) para o total caber no limite e sobrar min_free no disco.
    segs: [(arquivo, bytes)] do mais antigo ao mais novo. O ultimo e o que esta sendo gravado e nunca entra."""
    total = sum(b for _, b in segs)
    apagar = []
    for f, b in segs[:-1]:
        if total <= limit_bytes and free_bytes >= min_free:
            break
        apagar.append(f)
        total -= b
        free_bytes += b
    return apagar


def _limit_bytes() -> int:
    try:
        return int(float(harumi_store.get("vehicle.dash_gb", 8)) * 1e9)
    except (TypeError, ValueError):
        return int(8e9)


def dash_prune() -> None:
    """Aplica a cota em bytes REAIS (o tamanho de cada minuto varia com movimento, ruido e luz)."""
    if not DASH_DIR.is_dir():
        return
    try:
        free = shutil.disk_usage(DASH_DIR).free
    except OSError:
        return
    for f in plan_prune(_segments(), _limit_bytes(), free):
        try:
            f.unlink()
        except FileNotFoundError:
            pass
        except OSError as e:
            with _lock:
                _dash["erro"] = "não consegui apagar gravação antiga: " + type(e).__name__
            return
    try:
        free = shutil.disk_usage(DASH_DIR).free
    except OSError:
        return
    if free < DASH_MIN_FREE // 4 and len(_segments()) <= 1:
        with _lock:
            _dash["erro"] = "disco quase cheio: a dashcam não tem onde gravar"


def _dash_janitor(proc) -> None:
    while proc.poll() is None:
        try:
            dash_prune()
        except Exception as e:  # nunca derruba a gravacao
            with _lock:
                _dash["erro"] = "limpeza da dashcam: " + type(e).__name__
        time.sleep(DASH_CHECK_S)
    try:
        dash_prune()
    except Exception:
        pass


def dash_state(light: bool = False) -> dict:
    """light=True (resumo do painel lateral): so o estado da gravacao, sem listar os segmentos nem consultar o disco."""
    with _lock:
        p = _dash["proc"]
        rec = bool(p and p.poll() is None)
        if p and not rec and not _dash["erro"]:
            _dash["erro"] = "a gravação parou (código %s)" % p.returncode
        erro, dev, inicio = _dash["erro"], _dash["dev"], _dash["inicio"]
    if light:
        return {"gravando": rec, "erro": erro, "desde": inicio if rec else None}
    segs = _segments()
    used = sum(b for _, b in segs)
    try:
        livre = round(shutil.disk_usage(DASH_DIR).free / 1e9, 1) if DASH_DIR.is_dir() else None
    except OSError:
        livre = None
    return {"gravando": rec, "dev": dev if rec else None, "erro": erro,
            "desde": inicio if rec else None, "arquivos": len(segs), "usadoMB": round(used / 1e6, 1),
            "livreGB": livre, "limiteGB": harumi_store.get("vehicle.dash_gb", 8), "ffmpeg": bool(shutil.which("ffmpeg"))}


def dash_start() -> str | None:
    cam = next((c for c in cameras() if c["papel"] == "dashcam"), None)
    if not cam:
        return "Escolha qual câmera é a dashcam."
    if not shutil.which("ffmpeg"):
        return "ffmpeg não está instalado."
    DASH_DIR.mkdir(parents=True, exist_ok=True)
    dash_prune()  # gravacoes de antes do reinicio tambem contam na cota
    # Sem -segment_wrap: cada minuto vira um arquivo com data e hora; a cota em bytes e aplicada pelo _dash_janitor.
    cmd = ["ffmpeg", "-nostdin", "-loglevel", "error", "-f", "v4l2", "-video_size", "1280x720", "-i", cam["dev"],
           "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-f", "segment",
           "-segment_time", str(DASH_SEG_S), "-strftime", "1", "-reset_timestamps", "1",
           str(DASH_DIR / "seg-%Y%m%d-%H%M%S.mp4")]
    with _lock:
        if _dash["proc"] and _dash["proc"].poll() is None:
            return None
        try:
            _dash["proc"] = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError as e:
            return "Não consegui iniciar: " + str(e)[:80]
        _dash.update(dev=cam["dev"], erro=None, inicio=int(time.time()))
        proc = _dash["proc"]
    threading.Thread(target=_dash_janitor, args=(proc,), name="harumi-dashcam-cota", daemon=True).start()
    return None


def dash_stop():
    with _lock:
        p = _dash["proc"]
        if p and p.poll() is None:
            p.terminate()
            try:
                p.wait(5)
            except subprocess.TimeoutExpired:
                p.kill()
        _dash["proc"] = None


def device_signature() -> str:
    """Assinatura barata do hardware ligado (so nomes de arquivos em /dev e /sys, sem abrir nada). Muda quando um
    cabo serial, camera ou adaptador Bluetooth entra ou sai; a tela usa isso para saber quando pedir o inventario."""
    nomes = (sorted(glob.glob("/dev/serial/by-id/*")) + sorted(glob.glob("/sys/class/video4linux/video*"))
             + sorted(glob.glob("/sys/class/bluetooth/hci*")) + sorted(glob.glob("/sys/class/sound/pcmC*c")))
    return "%x" % (zlib.crc32("|".join(nomes).encode()) & 0xFFFFFFFF)


def summary() -> dict:
    """Resumo do painel lateral (consultado a cada 5 s): leituras e estados, sem listar cameras, sem pactl e sem
    somar os segmentos da dashcam."""
    ser = serial_adapters()
    ssm_port = harumi_store.get("vehicle.ssm1_port")
    radar_port = harumi_store.get("vehicle.radar_port")
    bt = bluetooth()

    def port_state(port):
        if port and any(s["id"] == port for s in ser):
            return "conectado"
        return "detectado" if ser else "nao_instalado"

    return {
        "ok": True,
        "agora": int(time.time()),
        "dispositivos": device_signature(),
        "motor": {"estado": port_state(ssm_port), "porta": ssm_port, "rpm": None, "aguaC": None, "kmh": None,
                  "nota": "Leitura SSM1 ainda não validada no carro." if ser else "Instale o cabo SSM1 (USB-serial 5 V)."},
        "bateria": battery(),
        "pneus": {"estado": "aguardando_sensores" if bt else "sem_bluetooth", "pneus": None,
                  "nota": "Escolha o modelo dos sensores BLE para ativar." if bt else "Precisa de adaptador Bluetooth."},
        "proximidade": {"estado": port_state(radar_port), "porta": radar_port, "setores": None,
                        "nota": "Instale o radar/sensor de ré e escolha a porta."},
        "dashcam": dash_state(light=True),
    }


def state() -> dict:
    """Inventario completo (aba do carro aberta ou dispositivo mudou): resumo + cameras, microfones, dashcam e portas."""
    out = summary()
    mics = microphones(force=True)
    out.update({
        "cameras": cameras(),
        "dashcam": dash_state(),
        "microfone": {"estado": "ok" if mics else "nao_instalado", "fontes": mics[:6]},
        "seriais": serial_adapters(),
    })
    return out


def _json(code, obj):
    return code, "application/json", json.dumps(obj, ensure_ascii=False).encode()


def _get(query):
    return _json(200, summary() if (query or {}).get("resumo") == "1" else state())


def _set(data):
    key, val = data.get("chave"), data.get("valor")
    if key == "cam_role":
        val = val if isinstance(val, dict) else {}
        papel = val.get("papel")
        cams = cameras()
        cam = None
        if val.get("id"):
            cam = next((c for c in cams if c["id"] == val.get("id")), None)
        elif val.get("nome"):  # tela antiga: so aceita se o nome for unico
            donos = [c for c in cams if c["nome"] == str(val.get("nome"))[:60]]
            cam = donos[0] if len(donos) == 1 else None
        if cam is None or papel not in ROLES:
            return _json(400, {"ok": False, "erro": "câmera ou papel inválido"})
        roles = {k: v for k, v in (harumi_store.get("vehicle.cam_roles", {}) or {}).items() if _is_cam_id(k)}
        if papel != "nenhum":  # um papel por camera
            roles = {k: v for k, v in roles.items() if v != papel}
        roles[cam["id"]] = papel
        harumi_store.set("vehicle.cam_roles", roles)
    elif key in ("ssm1_port", "radar_port"):
        if val is not None and not any(s["id"] == val for s in serial_adapters()):
            return _json(400, {"ok": False, "erro": "porta não encontrada"})
        harumi_store.set("vehicle." + key, val)
    elif key == "dash_gb":
        try:
            gb = float(val)
        except (TypeError, ValueError):
            return _json(400, {"ok": False, "erro": "número inválido"})
        if not 1 <= gb <= 200:
            return _json(400, {"ok": False, "erro": "entre 1 e 200 GB"})
        harumi_store.set("vehicle.dash_gb", gb)
    else:
        return _json(400, {"ok": False, "erro": "chave desconhecida"})
    return _json(200, state())


def _dashcam(data):
    if data.get("on"):
        err = dash_start()
        if err:
            return _json(400, {"ok": False, "erro": err})
    else:
        dash_stop()
    return _json(200, state())


ROUTES = {"/linux/vehicle": _get}
POST_ROUTES = {"/linux/vehicle-set": _set, "/linux/vehicle-dashcam": _dashcam}
