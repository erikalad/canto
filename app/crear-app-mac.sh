#!/bin/bash
# Crea Canto.app en tu carpeta Aplicaciones y un acceso en el Escritorio.
# Uso: bash app/crear-app-mac.sh  (iniciar.command lo hace solo la primera vez)
set -e
CARPETA="$(cd "$(dirname "$0")/.." && pwd)"
APP="$HOME/Applications/Canto.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Canto</string>
  <key>CFBundleDisplayName</key><string>Canto</string>
  <key>CFBundleIdentifier</key><string>app.canto.karaoke</string>
  <key>CFBundleExecutable</key><string>Canto</string>
  <key>CFBundleIconFile</key><string>icono</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>LSMinimumSystemVersion</key><string>10.13</string>
</dict></plist>
PLIST
python3 - "$CARPETA" "$APP/Contents/MacOS/Canto" "$CARPETA/app/lanzador-mac.sh" <<'PY' 2>/dev/null || sed "s|__CARPETA__|$CARPETA|" "$CARPETA/app/lanzador-mac.sh" > "$APP/Contents/MacOS/Canto"
import sys
carpeta, destino, plantilla = sys.argv[1:4]
open(destino, "w").write(open(plantilla).read().replace("__CARPETA__", carpeta.replace('"', '\\"')))
PY
chmod +x "$APP/Contents/MacOS/Canto"
# Ícono
if command -v iconutil >/dev/null && command -v sips >/dev/null; then
  SET="$(mktemp -d)/icono.iconset"; mkdir -p "$SET"
  for s in 16 32 64 128 256 512; do
    sips -z $s $s "$CARPETA/app/icono.png" --out "$SET/icon_${s}x${s}.png" >/dev/null
    d=$((s * 2)); [ $d -le 512 ] && sips -z $d $d "$CARPETA/app/icono.png" --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$SET" -o "$APP/Contents/Resources/icono.icns" || true
fi
touch "$APP"
# Acceso directo en el Escritorio
ln -sfn "$APP" "$HOME/Desktop/Canto" 2>/dev/null || true
echo "  ✓ Listo: Canto está en tu Escritorio y en Aplicaciones."
