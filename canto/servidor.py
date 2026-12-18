"""Servidor local de Canto. Se abre en http://localhost:8765"""
import os
import re
import shutil
import sys
import threading
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# El programa de YouTube necesita "deno", que se instala junto a Python.
os.environ["PATH"] = os.path.dirname(sys.executable) + os.pathsep + os.environ.get("PATH", "")

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import procesar as P

WEB = P.RAIZ / "web"
PUERTO = int(os.environ.get("CANTO_PUERTO", os.environ.get("PORT", "8765")))
HOST = os.environ.get("CANTO_HOST", "127.0.0.1")
# En internet se puede pedir una clave para que solo entren ustedes.
CLAVE = os.environ.get("CANTO_CLAVE", "")

app = FastAPI(title="Canto")
cola = ThreadPoolExecutor(max_workers=1)
tonos = ThreadPoolExecutor(max_workers=2)
_bloqueo_tonos = threading.Lock()
_tonos_en_curso = {}

YOUTUBE = re.compile(r"^https?://([a-z0-9-]+\.)?(youtube\.com|youtu\.be|music\.youtube\.com)/", re.I)


class Pedido(BaseModel):
    url: str


@app.get("/api/canciones")
def canciones():
    return P.listar()


@app.post("/api/canciones")
def agregar(p: Pedido):
    url = p.url.strip()
    if not YOUTUBE.match(url):
        raise HTTPException(400, "Pegá un link de YouTube (youtube.com o youtu.be).")
    cid = P.nueva(url, "Buscando la canción…")
    cola.submit(P.procesar, cid, url=url)
    return P.leer_info(cid)


@app.post("/api/canciones/archivo")
async def subir(archivo: UploadFile = File(...)):
    nombre = Path(archivo.filename or "cancion").stem[:120] or "Canción"
    cid = P.nueva("archivo", nombre)
    ext = Path(archivo.filename or "").suffix.lower()[:6] or ".mp3"
    if not re.fullmatch(r"\.[a-z0-9]{1,5}", ext):
        ext = ".mp3"
    destino = P.carpeta(cid) / f"original{ext}"
    with destino.open("wb") as f:
        shutil.copyfileobj(archivo.file, f)
    cola.submit(P.procesar, cid, archivo=str(destino))
    return P.leer_info(cid)


@app.post("/api/canciones/{cid}/reintentar")
def reintentar(cid: str):
    info = _info(cid)
    if info.get("origen", "").startswith("http"):
        P.guardar_info(cid, estado="en espera", error=None, progreso=0)
        cola.submit(P.procesar, cid, url=info["origen"])
        return P.leer_info(cid)
    raise HTTPException(400, "Para reintentar un archivo subido, volvé a subirlo.")


@app.delete("/api/canciones/{cid}")
def borrar(cid: str):
    _info(cid)
    P.borrar(cid)
    return {"ok": True}


@app.get("/api/canciones/{cid}/analisis")
def analisis(cid: str):
    p = P.carpeta(cid) / "analisis.json"
    if not p.exists():
        raise HTTPException(404, "Todavía no está lista")
    return FileResponse(p, media_type="application/json")


@app.get("/api/canciones/{cid}/audio/{pista}/{semitonos}")
def audio(cid: str, pista: str, semitonos: int):
    info = _info(cid)
    if info.get("estado") != "lista":
        raise HTTPException(409, "Todavía no está lista")
    if pista not in ("musica", "voz") or not -7 <= semitonos <= 7:
        raise HTTPException(400, "Pedido inválido")
    clave = (cid, pista, semitonos)
    with _bloqueo_tonos:
        fut = _tonos_en_curso.get(clave)
        if fut is None or fut.done():
            fut = tonos.submit(P.con_tono, cid, pista, semitonos)
            _tonos_en_curso[clave] = fut
    try:
        ruta = fut.result(timeout=600)
    except Exception as e:
        raise HTTPException(500, f"No pude cambiar el tono: {e}")
    return FileResponse(ruta, media_type="audio/mpeg")


def _clave_ok(encabezado):
    import base64
    import hmac
    if not encabezado.lower().startswith("basic "):
        return False
    try:
        _, _, clave = base64.b64decode(encabezado[6:]).decode("utf-8").partition(":")
    except Exception:
        return False
    return hmac.compare_digest(clave.encode(), CLAVE.encode())


def _info(cid):
    try:
        info = P.leer_info(cid)
    except ValueError:
        info = None
    if not info:
        raise HTTPException(404, "No encontré esa canción")
    return info


@app.middleware("http")
async def sin_cache(request, call_next):
    if CLAVE and not _clave_ok(request.headers.get("authorization", "")):
        return Response("Necesitás la clave de Canto.", status_code=401,
                        headers={"WWW-Authenticate": 'Basic realm="Canto", charset="UTF-8"'})
    resp = await call_next(request)
    if not request.url.path.startswith("/api/canciones/") or "/audio/" not in request.url.path:
        resp.headers["Cache-Control"] = "no-store"
    return resp


app.mount("/", StaticFiles(directory=WEB, html=True), name="web")


def main():
    import uvicorn
    P.BIBLIOTECA.mkdir(parents=True, exist_ok=True)
    # Marcar como error lo que quedó a medias si se cerró el programa.
    for info in P.listar():
        if info.get("estado") not in ("lista", "error"):
            P.guardar_info(info["id"], estado="error",
                           error="Se cerró el programa mientras se preparaba. Tocá Reintentar.")
    direccion = f"http://localhost:{PUERTO}"
    print(f"\n  🎤 Canto está andando en {direccion}\n  Para cerrarlo, cerrá esta ventana.\n", flush=True)
    if os.environ.get("CANTO_SIN_NAVEGADOR") != "1":
        threading.Timer(1.5, lambda: webbrowser.open(direccion)).start()
    uvicorn.run(app, host=HOST, port=PUERTO, log_level="warning")


if __name__ == "__main__":
    main()
