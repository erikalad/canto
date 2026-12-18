"""Todo el trabajo pesado: bajar el audio, separar la voz, analizarla y
cambiar la tonalidad."""
import json
import os
import re
import shutil
import subprocess
import sys
import time
import uuid
from pathlib import Path

import numpy as np
import soundfile as sf

from .analisis import analizar_voz, croma, notas_de, tonalidad

RAIZ = Path(__file__).resolve().parent.parent
BIBLIOTECA = Path(os.environ.get("CANTO_BIBLIOTECA", RAIZ / "biblioteca"))
TASA = 44100


def ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        encontrado = shutil.which("ffmpeg")
        if not encontrado:
            raise RuntimeError("No encontré ffmpeg. Volvé a correr el instalador.")
        return encontrado


def _correr(cmd):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-800:])
    return r


def carpeta(cid):
    if not re.fullmatch(r"[a-z0-9]{6,32}", cid or ""):
        raise ValueError("id inválido")
    return BIBLIOTECA / cid


def leer_info(cid):
    p = carpeta(cid) / "info.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None


def guardar_info(cid, **cambios):
    p = carpeta(cid) / "info.json"
    info = leer_info(cid) or {}
    info.update(cambios)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, p)
    return info


def listar():
    if not BIBLIOTECA.exists():
        return []
    out = []
    for d in BIBLIOTECA.iterdir():
        if d.is_dir():
            info = leer_info(d.name)
            if info:
                out.append(info)
    out.sort(key=lambda i: i.get("creada", 0), reverse=True)
    return out


def nueva(origen, titulo):
    cid = uuid.uuid4().hex[:12]
    carpeta(cid).mkdir(parents=True, exist_ok=True)
    guardar_info(cid, id=cid, origen=origen, titulo=titulo, estado="en espera",
                 progreso=0, error=None, creada=time.time())
    return cid


# ---------------------------------------------------------------- descarga

def bajar_de_youtube(cid, url):
    import yt_dlp
    destino = carpeta(cid)
    guardar_info(cid, estado="bajando el audio", progreso=0)

    def avance(d):
        if d.get("status") == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            if total:
                guardar_info(cid, progreso=round(100 * d.get("downloaded_bytes", 0) / total))

    opciones = {
        "format": "bestaudio/best",
        "outtmpl": str(destino / "original.%(ext)s"),
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "progress_hooks": [avance],
        "ffmpeg_location": ffmpeg(),
    }
    with yt_dlp.YoutubeDL(opciones) as ydl:
        info = ydl.extract_info(url, download=True)
    titulo = info.get("title") or "Canción"
    if info.get("duration") and info["duration"] > 15 * 60:
        raise RuntimeError("La canción dura más de 15 minutos.")
    archivos = [p for p in destino.glob("original.*") if p.suffix not in (".part", ".json")]
    if not archivos:
        raise RuntimeError("No se pudo bajar el audio.")
    miniatura = info.get("thumbnail")
    vid = info.get("id")
    if vid and re.fullmatch(r"[\w-]{6,20}", vid):
        miniatura = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
    guardar_info(cid, titulo=titulo, artista=info.get("artist") or info.get("creator") or info.get("uploader"),
                 cancion=info.get("track"), miniatura=miniatura)
    return archivos[0]


# ---------------------------------------------------------------- separación

def a_wav(entrada, salida):
    _correr([ffmpeg(), "-y", "-loglevel", "error", "-i", str(entrada), "-vn",
             "-ac", "2", "-ar", str(TASA), "-t", "900", str(salida)])


def separar(cid, mezcla_wav):
    """Separa voz y música con Demucs. Devuelve (voz, musica) como arrays (n, 2)."""
    guardar_info(cid, estado="separando la voz", progreso=0)
    if os.environ.get("CANTO_SEPARADOR") == "prueba":
        # Solo para las pruebas automáticas: usa pistas ya separadas.
        base = Path(os.environ["CANTO_PRUEBA_DIR"])
        voz, _ = sf.read(str(base / "voz.wav"), always_2d=True)
        mus, _ = sf.read(str(base / "musica.wav"), always_2d=True)
        return voz, mus

    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    modelo = get_model("htdemucs")
    modelo.eval()
    audio, sr = sf.read(str(mezcla_wav), dtype="float32", always_2d=True)
    mezcla = torch.from_numpy(audio.T.copy())
    ref = mezcla.mean(0)
    media, desvio = ref.mean(), ref.std() + 1e-8
    entrada = ((mezcla - media) / desvio)[None]
    largo = entrada.shape[-1]

    def avance(d):
        if d.get("state") == "end":
            total_modelos = d.get("models", 1)
            p = (d.get("model_idx_in_bag", 0) + min(1, d.get("segment_offset", 0) / largo)) / total_modelos
            guardar_info(cid, progreso=round(100 * p))

    dispositivos = []
    if torch.cuda.is_available():
        dispositivos.append("cuda")
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        dispositivos.append("mps")
    dispositivos.append("cpu")
    ultimo_error = None
    for disp in dispositivos:
        try:
            with torch.no_grad():
                fuentes = apply_model(modelo, entrada, device=disp, shifts=1, split=True,
                                      overlap=0.25, progress=False, callback=avance)[0]
            break
        except Exception as e:  # si la placa de video falla, seguimos con el procesador
            ultimo_error = e
            continue
    else:
        raise RuntimeError(f"No se pudo separar la voz: {ultimo_error}")
    fuentes = fuentes * desvio + media
    nombres = modelo.sources
    i_voz = nombres.index("vocals")
    voz = fuentes[i_voz]
    musica = fuentes.sum(0) - voz
    return voz.cpu().numpy().T, musica.cpu().numpy().T


def a_mp3(audio, sr, salida):
    tmp = Path(str(salida) + ".tmp.wav")
    sf.write(str(tmp), np.clip(audio, -1, 1), sr)
    try:
        _correr([ffmpeg(), "-y", "-loglevel", "error", "-i", str(tmp), "-codec:a",
                 "libmp3lame", "-q:a", "2", "-f", "mp3", str(salida) + ".part"])
        os.replace(str(salida) + ".part", salida)
    finally:
        tmp.unlink(missing_ok=True)


def procesar(cid, url=None, archivo=None):
    """Corre todo el proceso para una canción. Pensado para correr en segundo plano."""
    d = carpeta(cid)
    try:
        if url:
            fuente = bajar_de_youtube(cid, url)
        else:
            fuente = Path(archivo)
        guardar_info(cid, estado="preparando", progreso=0)
        mezcla = d / "mezcla.wav"
        a_wav(fuente, mezcla)
        voz, musica = separar(cid, mezcla)
        guardar_info(cid, estado="analizando tu guía", progreso=0)
        analisis = analizar_voz(voz.mean(axis=1), TASA)
        analisis["notas"] = notas_de(analisis)
        analisis["tonalidad"] = tonalidad(croma(musica.mean(axis=1), TASA), analisis["notas"])
        (d / "analisis.json").write_text(json.dumps(analisis), encoding="utf-8")
        guardar_info(cid, estado="guardando", progreso=50)
        a_mp3(musica, TASA, d / "musica_0.mp3")
        a_mp3(voz, TASA, d / "voz_0.mp3")
        guardar_info(cid, estado="buscando la letra", progreso=90, duracion=analisis["duracion"],
                     rango=analisis["rango"])
        try:
            buscar_letra(cid)
        except Exception:
            pass
        guardar_info(cid, estado="lista", progreso=100)
    except Exception as e:
        import logging, traceback
        logging.getLogger("canto").error("Falló la canción %s: %s\n%s", cid, e, traceback.format_exc()[-2500:])
        guardar_info(cid, estado="error", error=_explicar(e))
    finally:
        for p in list(d.glob("original.*")) + [d / "mezcla.wav"]:
            try:
                p.unlink(missing_ok=True)
            except Exception:
                pass


def _explicar(e):
    texto = str(e)
    bajo = texto.lower()
    if "sign in" in bajo or "confirm you" in bajo or "bot" in bajo:
        return ("YouTube no dejó bajar esta canción ahora. Probá de nuevo más tarde, "
                "o subí el archivo de audio (mp3) con el botón de al lado.")
    if "video unavailable" in bajo or "private" in bajo:
        return "Ese video no está disponible (puede ser privado o estar bloqueado)."
    if "unsupported url" in bajo or "is not a valid url" in bajo:
        return "Ese link no parece de YouTube. Copiá el link del video y volvé a probar."
    if "huggingface" in bajo or "fbaipublicfiles" in bajo or "urlopen" in bajo:
        return ("No pude bajar el programa que separa la voz (la primera vez necesita internet). "
                "Revisá la conexión y probá de nuevo.")
    return "Algo falló: " + texto[:300]


# ---------------------------------------------------------------- tonalidad

def _tiene_rubberband():
    if not hasattr(_tiene_rubberband, "v"):
        r = subprocess.run([ffmpeg(), "-hide_banner", "-filters"], stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, text=True)
        _tiene_rubberband.v = " rubberband " in r.stdout
    return _tiene_rubberband.v


def con_tono(cid, pista, semitonos):
    """Devuelve la ruta del mp3 de 'musica' o 'voz' movido 'semitonos' medios tonos."""
    if pista not in ("musica", "voz"):
        raise ValueError("pista inválida")
    semitonos = int(semitonos)
    if not -7 <= semitonos <= 7:
        raise ValueError("fuera de rango")
    d = carpeta(cid)
    salida = d / f"{pista}_{semitonos}.mp3"
    if salida.exists():
        return salida
    base = d / f"{pista}_0.mp3"
    factor = 2 ** (semitonos / 12)
    if _tiene_rubberband():
        filtro = f"rubberband=pitch={factor:.6f}:formant=preserved:transients=crisp"
        if pista == "voz":
            filtro = f"rubberband=pitch={factor:.6f}:formant=preserved"
    else:
        filtro = f"asetrate={TASA}*{factor:.6f},aresample={TASA},atempo={1 / factor:.6f}"
    _correr([ffmpeg(), "-y", "-loglevel", "error", "-i", str(base), "-af", filtro,
             "-codec:a", "libmp3lame", "-q:a", "2", "-f", "mp3", str(salida) + ".part"])
    os.replace(str(salida) + ".part", salida)
    return salida


def leer_analisis(cid):
    """Análisis con las notas (las canciones viejas no las tenían: se calculan y guardan)."""
    p = carpeta(cid) / "analisis.json"
    a = json.loads(p.read_text(encoding="utf-8"))
    cambio = False
    if "notas" not in a:
        a["notas"] = notas_de(a)
        cambio = True
    if "tonalidad" not in a:
        try:
            r = subprocess.run([ffmpeg(), "-loglevel", "error", "-i", str(carpeta(cid) / "musica_0.mp3"),
                                "-ac", "1", "-ar", "11025", "-f", "f32le", "-"], stdout=subprocess.PIPE, check=True)
            a["tonalidad"] = tonalidad(croma(np.frombuffer(r.stdout, dtype=np.float32), 11025), a["notas"])
            cambio = True
        except Exception:
            pass
    if cambio:
        p.write_text(json.dumps(a), encoding="utf-8")
    return a


def guardar_version(cid, tono, porcentaje):
    """Recuerda las versiones (tonos) que probaste y tu mejor % en cada una."""
    info = leer_info(cid) or {}
    versiones = info.get("versiones") or {}
    clave = str(int(tono))
    v = versiones.get(clave) or {}
    v["veces"] = v.get("veces", 0) + 1
    if porcentaje is not None:
        v["mejor"] = max(v.get("mejor", 0), int(porcentaje))
        v["ultimo"] = int(porcentaje)
    versiones[clave] = v
    return guardar_info(cid, versiones=versiones, ultimo_tono=int(tono))


def buscar_letra(cid, consulta=None):
    from . import letra
    info = leer_info(cid) or {}
    datos = letra.obtener(info, leer_analisis(cid)["notas"], consulta)
    (carpeta(cid) / "letra.json").write_text(json.dumps(datos, ensure_ascii=False), encoding="utf-8")
    return datos


def leer_letra(cid):
    p = carpeta(cid) / "letra.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return buscar_letra(cid)


def guardar_desfase(cid, desfase):
    datos = leer_letra(cid)
    datos["desfase"] = round(max(-60.0, min(60.0, float(desfase))), 2)
    (carpeta(cid) / "letra.json").write_text(json.dumps(datos, ensure_ascii=False), encoding="utf-8")
    return datos


def borrar(cid):
    shutil.rmtree(carpeta(cid), ignore_errors=True)


if __name__ == "__main__":
    # El servidor corre cada canción en un proceso aparte: si algo se cae feo, la app sigue andando.
    import argparse
    from .registro import preparar
    preparar()
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True)
    ap.add_argument("--url")
    ap.add_argument("--archivo")
    a = ap.parse_args()
    procesar(a.id, url=a.url, archivo=a.archivo)
