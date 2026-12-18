"""Un solo archivo de registro, canto.log, en la carpeta de Canto: fácil de encontrar y de mandar."""
import logging
import os
import platform
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARCHIVO = Path(os.environ.get("CANTO_LOG", RAIZ / "canto.log"))
log = logging.getLogger("canto")


def preparar():
    if log.handlers:
        return log
    try:  # que no crezca sin fin: si pasa de 2 MB, se queda con lo último
        if ARCHIVO.exists() and ARCHIVO.stat().st_size > 2_000_000:
            cola = ARCHIVO.read_bytes()[-400_000:]
            ARCHIVO.write_bytes(cola)
        manejador = logging.FileHandler(ARCHIVO, encoding="utf-8")
    except OSError:
        manejador = logging.StreamHandler()
    manejador.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s", "%Y-%m-%d %H:%M:%S"))
    log.addHandler(manejador)
    log.setLevel(logging.INFO)
    return log


def compu():
    return (f"{platform.system()} {platform.mac_ver()[0] or platform.release()} · {platform.machine()} · "
            f"Python {platform.python_version()} · {sys.executable}")
