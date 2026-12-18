#!/bin/bash
# Lo que corre cuando hacés doble clic en Canto.app. No muestra consola:
# prende el programa por dentro y abre la pantalla como una app.
# Si algo falla, lo dice con una ventanita (en vez de abrir una pantalla que no anda).
CARPETA="${1:-__CARPETA__}"
URL="http://localhost:8765"
LOG="$CARPETA/canto.log"
cd "$CARPETA" || { osascript -e 'display alert "No encuentro la carpeta de Canto" message "Volvé a abrir iniciar.command para arreglarlo."'; exit 1; }

reinstalar() {   # $1 = qué pasó
  local r
  r=$(osascript -e "display dialog \"$1\" with title \"Canto\" buttons {\"Ver el registro\", \"Reinstalar\"} default button \"Reinstalar\" with icon caution" -e 'button returned of result' 2>/dev/null)
  if [ "$r" = "Ver el registro" ]; then open -R "$LOG"; else open -a Terminal "$CARPETA/iniciar.command"; fi
  exit 1
}
anotar() { echo "$(date '+%Y-%m-%d %H:%M:%S') LANZADOR $*" >> "$LOG"; }

# Si falta instalar o hay algo nuevo para instalar, abrimos el instalador (esa vez sí con ventana).
if [ ! -x .venv/bin/python ] || ! cmp -s requirements.txt .venv/instalado.txt; then
  anotar "Falta instalar o actualizar: abro iniciar.command"
  open -a Terminal "$CARPETA/iniciar.command"
  exit 0
fi

if ! curl -s -o /dev/null --max-time 1 "$URL/api/latido"; then
  # ¿El Python de esta carpeta anda en esta Mac? (si se copió la carpeta de otra compu, por ejemplo, no)
  if ! ERR=$(.venv/bin/python -c "import fastapi, uvicorn, numpy, soundfile" 2>&1); then
    anotar "El Python de .venv no arranca: $ERR"
    rm -f .venv/instalado.txt
    reinstalar "Canto tiene que reinstalarse en esta compu (lo que estaba instalado no funciona acá). Tocá Reinstalar: tarda unos minutos y después se abre solo."
  fi
  anotar "Arranco el servidor"
  CANTO_SIN_NAVEGADOR=1 CANTO_AUTOAPAGAR=1 nohup .venv/bin/python -m canto.servidor >> "$LOG" 2>&1 &
  PID=$!
  LISTO=0
  for _ in $(seq 1 120); do
    if curl -s -o /dev/null --max-time 1 "$URL/api/latido"; then LISTO=1; break; fi
    if ! kill -0 "$PID" 2>/dev/null; then break; fi   # se cerró: no tiene sentido esperar más
    sleep 0.25
  done
  if [ "$LISTO" != 1 ]; then
    anotar "El servidor no respondió"
    if lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
      reinstalar "Otro programa está usando el lugar de Canto (puerto 8765). Reiniciá la compu y abrí Canto de nuevo. Si sigue, tocá Ver el registro y mandame el archivo canto.log."
    fi
    reinstalar "Canto no pudo arrancar en esta compu. Tocá Reinstalar para arreglarlo (tarda unos minutos). Si sigue igual, tocá Ver el registro y mandame el archivo canto.log."
  fi
  # YouTube cambia seguido: actualizamos el programa que baja el audio, ya con Canto andando
  (nohup .venv/bin/python -m pip install -q -U "yt-dlp[default]" >> "$LOG" 2>&1 &)
fi

# Abrir como app (ventana sin barras del navegador) con Chrome o Edge; si no, el navegador de siempre.
for nav in "Google Chrome" "Microsoft Edge" "Brave Browser"; do
  if [ -d "/Applications/$nav.app" ] || [ -d "$HOME/Applications/$nav.app" ]; then
    open -na "$nav" --args --app="$URL" --window-size=1360,920
    exit 0
  fi
done
open "$URL"
