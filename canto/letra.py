"""Letra sincronizada desde LRCLIB (https://lrclib.net), una base libre y gratuita
de letras con tiempos. Si no está, la canción se canta igual sin letra."""
import json
import re
import ssl
import urllib.parse
import urllib.request

import numpy as np

UA = "Canto/1.0 (karaoke personal; https://github.com)"
API = "https://lrclib.net/api/search"


def _contexto_ssl():
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


def _pedir(params):
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15, context=_contexto_ssl()) as r:
        return json.loads(r.read().decode("utf-8"))


RUIDO = re.compile(
    r"\((?:[^)]*(?:official|oficial|video|audio|lyric|letra|visualizer|live|en vivo|remaster|hd|4k|mv)[^)]*)\)"
    r"|\[(?:[^\]]*)\]"
    r"|\b(?:official (?:music )?video|video oficial|lyrics?|letra|audio oficial|official audio|hd|4k)\b",
    re.I)


def separar_titulo(titulo, artista=None):
    """'Artista - Canción (Video Oficial)' -> ('Artista', 'Canción')."""
    t = RUIDO.sub("", titulo or "")
    t = re.sub(r"\s+(?:ft\.?|feat\.?|featuring)\s+.*$", "", t, flags=re.I)
    t = re.sub(r"\s{2,}", " ", t).strip(" -|·")
    if artista:
        artista = re.sub(r"\s*(?:-\s*Topic|VEVO|Oficial|Official)\s*$", "", artista, flags=re.I).strip()
    for sep in (" - ", " – ", " — ", " | "):
        if sep in t:
            a, c = t.split(sep, 1)
            return (artista or a.strip()), c.strip(" -|")
    return artista, t


def buscar(titulo, artista=None, cancion=None, duracion=None, consulta=None):
    """Devuelve el mejor resultado con letra sincronizada, o None."""
    intentos = []
    if consulta:
        intentos.append({"q": consulta})
    else:
        if cancion and artista:
            intentos.append({"track_name": cancion, "artist_name": artista})
        a, c = separar_titulo(titulo, artista)
        if c and a:
            intentos.append({"track_name": c, "artist_name": a})
        intentos.append({"q": " ".join(x for x in (a, c) if x) or titulo})
    vistos = set()
    for p in intentos:
        clave = json.dumps(p, sort_keys=True)
        if clave in vistos:
            continue
        vistos.add(clave)
        try:
            res = _pedir(p)
        except Exception:
            continue
        con = [r for r in res if r.get("syncedLyrics")]
        if not con:
            continue
        if duracion:
            con.sort(key=lambda r: abs((r.get("duration") or 0) - duracion))
        return con[0]
    return None


TIEMPO = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\]")


def leer_lrc(texto):
    """LRC -> [[segundo, texto], ...] ordenado. Las líneas vacías marcan pausas."""
    desfase = 0.0
    m = re.search(r"\[offset:\s*([+-]?\d+)\]", texto, re.I)
    if m:
        desfase = int(m.group(1)) / 1000.0
    lineas = []
    for fila in texto.splitlines():
        tiempos = TIEMPO.findall(fila)
        if not tiempos:
            continue
        letra = TIEMPO.sub("", fila)
        letra = re.sub(r"<\d+:\d+(?:\.\d+)?>", "", letra).strip()
        for mm, ss in tiempos:
            lineas.append([round(int(mm) * 60 + float(ss) - desfase, 2), letra])
    lineas.sort(key=lambda x: x[0])
    return lineas


def alinear(lineas, notas, maximo=25.0):
    """Busca cuánto correr la letra para que cada renglón empiece cuando empieza
    a cantar la voz (los videos de YouTube a veces tienen una intro más larga)."""
    inicios = np.array([l[0] for l in lineas if l[1]], dtype=float)
    ataques = np.array(sorted(n[0] for n in notas), dtype=float)
    if inicios.size < 3 or ataques.size < 5:
        return 0.0

    def puntaje(d):
        p = inicios + d
        idx = np.clip(np.searchsorted(ataques, p), 1, ataques.size - 1)
        dist = np.minimum(np.abs(ataques[idx] - p), np.abs(ataques[idx - 1] - p))
        return float(np.exp(-(dist / 0.3) ** 2).sum())

    candidatos = np.arange(-maximo, maximo + 0.001, 0.05)
    valores = np.array([puntaje(d) for d in candidatos])
    mejor = candidatos[int(np.argmax(valores))]
    if valores.max() - puntaje(0.0) < 0.12 * inicios.size:
        return 0.0
    return round(float(mejor), 2)


def obtener(info, notas, consulta=None):
    r = buscar(info.get("titulo", ""), info.get("artista"), info.get("cancion"),
               info.get("duracion"), consulta)
    if not r:
        return {"estado": "sin_letra", "lineas": [], "desfase": 0.0, "consulta": consulta}
    lineas = leer_lrc(r["syncedLyrics"])
    return {
        "estado": "ok",
        "fuente": "LRCLIB",
        "artista": r.get("artistName"),
        "cancion": r.get("trackName"),
        "lineas": lineas,
        "desfase": alinear(lineas, notas),
        "consulta": consulta,
    }
