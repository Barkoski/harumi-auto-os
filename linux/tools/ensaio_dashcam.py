#!/usr/bin/env python3
"""Ensaio de custo da dashcam do Harumi numa Orange Pi 5, sem camera (so biblioteca padrao).

Roda o mesmo ffmpeg que linux/plugins/vehicle.py::dash_start monta (libx264 -preset ultrafast -crf 28,
1280x720, segmentos de 60 s com nome strftime), trocando so a entrada (v4l2) pela fonte sintetica do
ffmpeg. Mede CPU (total, por nucleo e do ffmpeg), temperatura e MB gerados, e apaga tudo no fim.

Uso:
    python3 ensaio_dashcam.py                      # 180 s
    python3 ensaio_dashcam.py --segundos 600
    python3 ensaio_dashcam.py --taskset 0-3        # fixa nos nucleos 0-3 (os A55 do RK3588) para comparar
    python3 ensaio_dashcam.py --taskset 4-7        # nucleos A76

Diferencas em relacao a dashcam real (o resultado e uma estimativa, nao o custo exato):
  - a camera real entrega quadros pelo v4l2 (possivelmente MJPEG, que custa decodificacao); aqui a
    fonte e sintetica e gerada pelo proprio ffmpeg (custo de geracao do testsrc2 entra na medida).
  - o codigo da dashcam NAO fixa fps (-framerate): vale o padrao da camera. Aqui usa-se 30 fps
    [VERIFICAR o fps real da camera com `v4l2-ctl --list-formats-ext`].
  - testsrc2 tem movimento e detalhe constantes; o tamanho do arquivo de uma estrada real pode diferir.
"""
import argparse
import glob
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time

FPS = 30            # o codigo da dashcam nao define fps; 30 e o padrao assumido [VERIFICAR na camera real]
SEG_S = 60          # igual a DASH_SEG_S em vehicle.py
LIMITE_C = 80.0     # aborta acima disso
INTERVALO_S = 2.0
GB_COTA = 8         # cota padrao da dashcam (vehicle.dash_gb)


def montar_cmd(saida_dir, segundos, taskset=None):
    # [VERIFICAR] sintaxe lavfi/testsrc2: forma `-f lavfi -i testsrc2=size=1280x720:rate=30`
    # (ffmpeg.org/ffmpeg-filters.html#testsrc) - nao foi possivel conferir a pagina oficial nesta sessao.
    # -re: le a fonte em tempo real (1x); sem ele o ffmpeg codificaria o mais rapido possivel e a
    # medida de CPU nao representaria uma gravacao ao vivo.
    # Do "-an" em diante e identico a vehicle.py::dash_start.
    cmd = ["ffmpeg", "-nostdin", "-loglevel", "error", "-re", "-f", "lavfi",
           "-i", "testsrc2=size=1280x720:rate=%d" % FPS,
           "-t", str(int(segundos) + 10),  # rede de seguranca; o ensaio encerra por conta propria
           "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-f", "segment",
           "-segment_time", str(SEG_S), "-strftime", "1", "-reset_timestamps", "1",
           os.path.join(saida_dir, "seg-%Y%m%d-%H%M%S.mp4")]
    if taskset:
        cmd = ["taskset", "-c", taskset] + cmd
    return cmd


# ---------- leituras de /proc e /sys (degradam sem /proc, p.ex. no Windows) ----------

def ler_stat_cpu():
    """{'cpu': (busy, total), 'cpu0': ...} em ticks; None se /proc/stat nao existir."""
    try:
        out = {}
        with open("/proc/stat") as f:
            for ln in f:
                if not ln.startswith("cpu"):
                    break
                p = ln.split()
                v = [int(x) for x in p[1:]]
                total = sum(v[:8])               # user nice system idle iowait irq softirq steal
                idle = v[3] + (v[4] if len(v) > 4 else 0)
                out[p[0]] = (total - idle, total)
        return out or None
    except (OSError, ValueError):
        return None


def ler_ticks_proc(pid):
    """utime+stime do processo em ticks; None se indisponivel."""
    try:
        with open("/proc/%d/stat" % pid) as f:
            s = f.read()
        campos = s[s.rindex(")") + 2:].split()   # depois do "(comm)"
        return int(campos[11]) + int(campos[12])  # utime, stime
    except (OSError, ValueError, IndexError):
        return None


def temp_max():
    """Maior temperatura entre as thermal_zone*, em graus C; None se nao houver."""
    vals = []
    for p in glob.glob("/sys/class/thermal/thermal_zone*/temp"):
        try:
            with open(p) as f:
                vals.append(int(f.read().strip()) / 1000.0)
        except (OSError, ValueError):
            pass
    return max(vals) if vals else None


def tamanho_mb(saida_dir):
    tot = 0
    for p in glob.glob(os.path.join(saida_dir, "seg-*.mp4")):
        try:
            tot += os.path.getsize(p)
        except OSError:
            pass
    return tot / 1e6


def limpar(saida_dir, era_temporario):
    if era_temporario:
        shutil.rmtree(saida_dir, ignore_errors=True)
        return
    for p in glob.glob(os.path.join(saida_dir, "seg-*.mp4")):
        try:
            os.remove(p)
        except OSError:
            pass


def parar(proc):
    if proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=8)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()


def media(xs):
    return sum(xs) / len(xs) if xs else None


def fmt(v, casas=2, unid=""):
    return "n/d" if v is None else ("%.*f%s" % (casas, v, unid))


def main():
    ap = argparse.ArgumentParser(description="Mede o custo (CPU, temperatura, disco) da dashcam do Harumi com fonte sintetica.")
    ap.add_argument("--segundos", type=int, default=180, help="duracao do ensaio (padrao 180)")
    ap.add_argument("--saida", default=None, help="diretorio de saida (padrao: temporario); so os seg-*.mp4 sao apagados")
    ap.add_argument("--taskset", default=None, help='nucleos para fixar o ffmpeg, ex.: "0-3" (precisa do comando taskset)')
    a = ap.parse_args()
    if a.segundos < 4:
        ap.error("--segundos deve ser >= 4")

    if not shutil.which("ffmpeg"):
        print("ERRO: ffmpeg nao encontrado. Instale com: sudo apt install ffmpeg", file=sys.stderr)
        return 2
    if a.taskset and not shutil.which("taskset"):
        print("ERRO: --taskset pedido, mas o comando taskset nao existe nesta maquina.", file=sys.stderr)
        return 2

    era_temp = a.saida is None
    saida = tempfile.mkdtemp(prefix="ensaio-dashcam-") if era_temp else a.saida
    os.makedirs(saida, exist_ok=True)

    cmd = montar_cmd(saida, a.segundos, a.taskset)
    print("Comando: " + " ".join(cmd))

    tem_proc = ler_stat_cpu() is not None
    if not tem_proc:
        print("AVISO: /proc/stat indisponivel (nao e Linux?). CPU nao sera medida; so tempo, disco e temperatura (se houver).")
    if temp_max() is None:
        print("AVISO: nenhuma /sys/class/thermal/thermal_zone*/temp; temperatura nao sera medida nem vigiada.")

    clk = 100
    try:
        clk = os.sysconf("SC_CLK_TCK")
    except (AttributeError, ValueError, OSError):
        pass
    ncpu = os.cpu_count() or 1

    proc = None
    abortou = None
    t_ini = t_fim = None
    amostras_total, amostras_proc, temps = [], [], []
    por_nucleo = {}   # nome -> lista de fracoes 0..1
    t0_temp = temp_max()
    codigo = 0
    try:
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        t_ini = time.monotonic()
        ant_stat = ler_stat_cpu()
        ant_tick = ler_ticks_proc(proc.pid)
        ant_t = t_ini
        while True:
            time.sleep(INTERVALO_S)
            agora = time.monotonic()
            if proc.poll() is not None:
                abortou = "ffmpeg encerrou sozinho (codigo %s)" % proc.returncode
                break
            tmp = temp_max()
            if tmp is not None:
                temps.append(tmp)
                if tmp > LIMITE_C:
                    abortou = "temperatura %.1f C passou de %.0f C" % (tmp, LIMITE_C)
                    codigo = 3
                    break
            dt = agora - ant_t
            stat = ler_stat_cpu()
            if stat and ant_stat and dt > 0:
                b, t = stat["cpu"][0] - ant_stat["cpu"][0], stat["cpu"][1] - ant_stat["cpu"][1]
                if t > 0:
                    amostras_total.append(b / t * ncpu)  # nucleos equivalentes
                for nome, (nb, nt) in stat.items():
                    if nome == "cpu" or nome not in ant_stat:
                        continue
                    db, dtt = nb - ant_stat[nome][0], nt - ant_stat[nome][1]
                    if dtt > 0:
                        por_nucleo.setdefault(nome, []).append(db / dtt)
            tick = ler_ticks_proc(proc.pid)
            if tick is not None and ant_tick is not None and dt > 0:
                amostras_proc.append((tick - ant_tick) / clk / dt)  # nucleos equivalentes
            ant_stat, ant_tick, ant_t = stat, tick, agora
            if agora - t_ini >= a.segundos:
                break
        t_fim = time.monotonic()
        mb = tamanho_mb(saida)   # medido antes de encerrar; o segmento aberto ainda pode crescer um pouco
        parar(proc)
        mb = max(mb, tamanho_mb(saida))
        if proc.stderr:
            err = proc.stderr.read().decode("utf-8", "replace").strip()
            if err and abortou and "encerrou sozinho" in abortou:
                print("ffmpeg disse: " + err[-500:])
    except KeyboardInterrupt:
        abortou = "interrompido pelo usuario"
        codigo = 130
        t_fim = time.monotonic()
        mb = tamanho_mb(saida)
    finally:
        if proc is not None:
            parar(proc)
        limpar(saida, era_temp)

    dur = (t_fim - t_ini) if (t_ini and t_fim) else 0.0
    mb_min = (mb / (dur / 60.0)) if dur > 0 else None
    min_8gb = (GB_COTA * 1000.0 / mb_min) if mb_min else None
    res = {
        "segundos_pedidos": a.segundos, "segundos_reais": round(dur, 1), "taskset": a.taskset, "nucleos": ncpu,
        "cpu_total_media_nucleos": media(amostras_total), "cpu_total_pico_nucleos": max(amostras_total) if amostras_total else None,
        "cpu_ffmpeg_media_nucleos": media(amostras_proc), "cpu_ffmpeg_pico_nucleos": max(amostras_proc) if amostras_proc else None,
        "cpu_por_nucleo_media_pct": {k: round(media(v) * 100, 1) for k, v in sorted(por_nucleo.items(), key=lambda kv: int(kv[0][3:]))},
        "temp_inicial_c": t0_temp, "temp_final_c": temps[-1] if temps else None, "temp_pico_c": max(temps) if temps else None,
        "mb_gerados": round(mb, 1), "mb_por_min": round(mb_min, 2) if mb_min else None,
        "minutos_em_8gb": round(min_8gb, 0) if min_8gb else None,
        "abortado": abortou, "ok": abortou is None,
    }
    for k, v in list(res.items()):
        if isinstance(v, float):
            res[k] = round(v, 3)

    print()
    print("=== Resumo do ensaio da dashcam ===")
    print("Duracao medida: %s s (pedido: %d s)%s" % (fmt(dur, 1), a.segundos, ", fixado em nucleos " + a.taskset if a.taskset else ""))
    if abortou:
        print("ATENCAO: ensaio interrompido: " + abortou)
    print("CPU total (nucleos equivalentes de %d): media %s, pico %s" % (ncpu, fmt(res["cpu_total_media_nucleos"]), fmt(res["cpu_total_pico_nucleos"])))
    print("CPU do ffmpeg (nucleos equivalentes): media %s, pico %s" % (fmt(res["cpu_ffmpeg_media_nucleos"]), fmt(res["cpu_ffmpeg_pico_nucleos"])))
    if por_nucleo:
        print("CPU media por nucleo: " + ", ".join("%s %s%%" % (k, v) for k, v in res["cpu_por_nucleo_media_pct"].items()))
    print("Temperatura: inicial %s, final %s, pico %s" % (fmt(res["temp_inicial_c"], 1, " C"), fmt(res["temp_final_c"], 1, " C"), fmt(res["temp_pico_c"], 1, " C")))
    print("Gravado: %s MB (%s MB/min); em %d GB cabem cerca de %s minutos" % (fmt(mb, 1), fmt(mb_min), GB_COTA, fmt(min_8gb, 0)))
    print("Lembrete: fonte sintetica (testsrc2); a camera real pode mudar tamanho e CPU (ver docstring).")
    print("Arquivos do ensaio apagados.")
    print(json.dumps(res, ensure_ascii=False, separators=(",", ":")))
    return codigo


if __name__ == "__main__":
    sys.exit(main())
