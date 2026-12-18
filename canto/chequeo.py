"""Revisa que en esta compu esté todo lo que Canto necesita. Corre aparte del servidor:
si algo se rompe feo (por ejemplo una librería que no es para este tipo de Mac), no tumba la app.
Imprime un JSON con lo que encontró."""
import json
import os
import shutil
import subprocess
import sys


def probar(nombre, codigo):
    try:
        r = subprocess.run([sys.executable, "-c", codigo], capture_output=True, text=True, timeout=180)
    except subprocess.TimeoutExpired:
        return {"nombre": nombre, "ok": False, "detalle": "tardó demasiado en responder"}
    if r.returncode == 0:
        return {"nombre": nombre, "ok": True, "detalle": r.stdout.strip()[-200:]}
    if r.returncode < 0:
        detalle = f"se cerró de golpe (señal {-r.returncode}): probablemente no es la versión para esta compu"
    else:
        detalle = (r.stderr.strip().splitlines() or ["error"])[-1][:300]
    return {"nombre": nombre, "ok": False, "detalle": detalle}


def main():
    os.environ["PATH"] = os.path.dirname(sys.executable) + os.pathsep + os.environ.get("PATH", "")
    pruebas = [
        ("numpy y soundfile", "import numpy, soundfile; print(numpy.__version__)"),
        ("el programa que baja de YouTube (yt-dlp)", "import yt_dlp; print(yt_dlp.version.__version__)"),
        ("ffmpeg (convierte el audio)", "import imageio_ffmpeg, subprocess; f=imageio_ffmpeg.get_ffmpeg_exe(); "
                                         "subprocess.run([f,'-version'],check=True,capture_output=True); print(f)"),
        ("el programa que separa la voz (torch y demucs)", "import torch, demucs; print(torch.__version__)"),
    ]
    res = [probar(n, c) for n, c in pruebas]
    deno = shutil.which("deno")
    res.append({"nombre": "deno (lo pide YouTube)", "ok": bool(deno), "detalle": deno or "no está instalado"})
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
