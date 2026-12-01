"""Caminhos dos testes de interface e de Android, configuraveis por variavel de ambiente.

Os padroes sao os da maquina de desenvolvimento (Windows com Edge e o toolchain em work/android-toolchain). Em outra
maquina ou no CI, basta definir:
  HARUMI_BROWSER     executavel do Chromium/Edge/Chrome. Vazio ou inexistente: usa o Chromium do Playwright.
  HARUMI_ADB         caminho do adb. Padrao: work/android-toolchain/android-sdk/platform-tools/adb(.exe), senao "adb".
  HARUMI_ADB_SERIAL  serial do emulador ou aparelho. Padrao: emulator-5554.
  HARUMI_EVIDENCE    pasta das capturas e resultados. Padrao: a pasta que cada teste ja usava (docs/evidencias...).
"""
from __future__ import annotations

import os
import shutil
from pathlib import Path

_EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
SERIAL = os.environ.get("HARUMI_ADB_SERIAL") or "emulator-5554"


def browser_kwargs() -> dict:
    """Argumentos extras para p.chromium.launch(): executable_path so quando o arquivo existe."""
    exe = os.environ.get("HARUMI_BROWSER")
    if exe is None:
        exe = _EDGE
    return {"executable_path": exe} if exe and Path(exe).is_file() else {}


def adb(base: Path) -> str:
    env = os.environ.get("HARUMI_ADB")
    if env:
        return env
    tools = Path(base) / "work/android-toolchain/android-sdk/platform-tools"
    for name in ("adb.exe", "adb"):
        if (tools / name).is_file():
            return str(tools / name)
    return shutil.which("adb") or "adb"


def evidence(default: Path) -> Path:
    out = Path(os.environ.get("HARUMI_EVIDENCE") or default)
    out.mkdir(parents=True, exist_ok=True)
    return out
