#!/bin/bash
# lanzador v2 — lo que corre el ícono Canto.app. Solo busca la carpeta de Canto y le pasa la posta,
# así cada actualización del repositorio llega sola al ícono.
CARPETA="__CARPETA__"
if [ -f "$CARPETA/app/abrir-mac.sh" ]; then
  exec /bin/bash "$CARPETA/app/abrir-mac.sh" "$CARPETA"
fi
osascript -e 'display alert "No encuentro la carpeta de Canto" message "¿La moviste o la borraste? Volvé a abrir iniciar.command desde la carpeta canto y el ícono se arregla solo."'
