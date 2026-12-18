"""Busca canciones en YouTube por nombre (sin bajar nada). Corre en un proceso aparte."""
import json
import os
import re
import sys


def buscar(q):
    import yt_dlp
    with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "extract_flat": True,
                           "skip_download": True}) as ydl:
        res = ydl.extract_info(f"ytsearch10:{q}", download=False)
    salida = []
    for e in res.get("entries") or []:
        vid = e.get("id")
        if not vid or not re.fullmatch(r"[\w-]{6,20}", vid):
            continue
        dur = e.get("duration")
        if dur and dur > 15 * 60:
            continue
        salida.append({
            "id": vid,
            "titulo": e.get("title") or "",
            "canal": e.get("channel") or e.get("uploader") or "",
            "duracion": dur,
            "miniatura": f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg",
            "url": f"https://www.youtube.com/watch?v={vid}",
        })
    return salida


if __name__ == "__main__":
    os.environ["PATH"] = os.path.dirname(sys.executable) + os.pathsep + os.environ.get("PATH", "")
    print(json.dumps(buscar(sys.argv[1])))
