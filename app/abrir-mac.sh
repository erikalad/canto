#!/bin/bash
# Lo que corre cuando hacés doble clic en Canto.app. No muestra consola:
# prende el programa por dentro y abre la pantalla como una app.
CARPETA="__CARPETA__"
URL="http://localhost:8765"
cd "$CARPETA" || { osascript -e 'display alert "No encuentro la carpeta de Canto" message "Volvé a abrir iniciar.command para arreglarlo."'; exit 1; }

# Si falta instalar o hay algo nuevo para instalar, abrimos el instalador (esa vez sí con ventana).
if [ ! -x .venv/bin/python ] || ! cmp -s requirements.txt .venv/instalado.txt; then
  open -a Terminal "$CARPETA/iniciar.command"
  exit 0
fi

if ! curl -s -o /dev/null --max-time 1 "$URL/api/latido"; then
  mkdir -p "$HOME/Library/Logs"
  CANTO_SIN_NAVEGADOR=1 CANTO_AUTOAPAGAR=1 nohup .venv/bin/python -m canto.servidor >> "$HOME/Library/Logs/canto.log" 2>&1 &
  # YouTube cambia seguido: actualizamos el programa que baja el audio, sin molestar
  (nohup .venv/bin/python -m pip install -q -U "yt-dlp[default]" > /dev/null 2>&1 &)
  for _ in $(seq 1 80); do
    curl -s -o /dev/null --max-time 1 "$URL/api/latido" && break
    sleep 0.25
  done
fi

# Abrir como app (ventana sin barras del navegador) con Chrome o Edge; si no, el navegador de siempre.
for nav in "Google Chrome" "Microsoft Edge" "Brave Browser"; do
  if [ -d "/Applications/$nav.app" ] || [ -d "$HOME/Applications/$nav.app" ]; then
    open -na "$nav" --args --app="$URL" --window-size=1360,920
    exit 0
  fi
done
open "$URL"
