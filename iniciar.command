#!/bin/bash
# Canto: doble clic para abrir (Mac). En Linux: bash iniciar.command
cd "$(dirname "$0")" || exit 1

PY=""
for c in python3.12 python3.13 python3.11 python3.10 python3; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)' 2>/dev/null; then
    PY="$c"; break
  fi
done
if [ -z "$PY" ]; then
  echo ""
  echo "  Falta instalar Python 3.12."
  echo "  Bajalo de https://www.python.org/downloads/ , instalalo y volvé a abrir Canto."
  (command -v open >/dev/null && open "https://www.python.org/downloads/") 2>/dev/null
  read -r -p "  Apretá Enter para cerrar…"
  exit 1
fi

if [ ! -x .venv/bin/python ]; then
  echo "  Primera vez: preparando Canto (tarda unos minutos, solo esta vez)…"
  "$PY" -m venv .venv || { read -r -p "  No se pudo preparar. Enter para cerrar…"; exit 1; }
fi

if ! cmp -s requirements.txt .venv/instalado.txt; then
  echo "  Instalando lo necesario (puede tardar 5 a 10 minutos la primera vez)…"
  .venv/bin/python -m pip install --upgrade pip -q
  if .venv/bin/python -m pip install -r requirements.txt; then
    cp requirements.txt .venv/instalado.txt
  else
    read -r -p "  Algo falló al instalar. Revisá la conexión a internet y volvé a abrir. Enter para cerrar…"
    exit 1
  fi
else
  # YouTube cambia seguido: actualizamos el programa que baja el audio.
  .venv/bin/python -m pip install -q -U "yt-dlp[default]" >/dev/null 2>&1
fi

# En Mac: crear el ícono de Canto (doble clic y se abre sin esta ventana)
if [ "$(uname)" = "Darwin" ] && ! grep -qs "lanzador v2" "$HOME/Applications/Canto.app/Contents/MacOS/Canto"; then
  bash app/crear-app-mac.sh || true
  echo ""
  echo "  A partir de ahora abrí Canto con el ícono del Escritorio (o desde Aplicaciones)."
  echo ""
fi

echo "  (Si algo falla, el detalle queda en el archivo canto.log de esta carpeta.)"
.venv/bin/python -m canto.servidor
