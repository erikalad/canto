@echo off
rem Canto: doble clic para abrir (Windows)
cd /d "%~dp0"
chcp 65001 >nul
set "PY="
for %%v in (3.12 3.13 3.11 3.10) do (
  if not defined PY (
    py -%%v -c "import sys" >nul 2>&1 && set "PY=py -%%v"
  )
)
if not defined PY (
  python -c "import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)" >nul 2>&1 && set "PY=python"
)
if not defined PY (
  echo.
  echo   Falta instalar Python 3.12.
  echo   Bajalo de https://www.python.org/downloads/ ^(marca "Add python.exe to PATH"^) y volve a abrir Canto.
  start "" https://www.python.org/downloads/
  pause
  exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
  echo   Primera vez: preparando Canto ^(tarda unos minutos, solo esta vez^)...
  %PY% -m venv .venv
  if errorlevel 1 ( pause & exit /b 1 )
)

fc /b requirements.txt .venv\instalado.txt >nul 2>&1
if errorlevel 1 (
  echo   Instalando lo necesario ^(puede tardar 5 a 10 minutos la primera vez^)...
  .venv\Scripts\python.exe -m pip install --upgrade pip -q
  .venv\Scripts\python.exe -m pip install -r requirements.txt
  if errorlevel 1 (
    echo   Algo fallo al instalar. Revisa la conexion a internet y volve a abrir.
    pause
    exit /b 1
  )
  copy /y requirements.txt .venv\instalado.txt >nul
) else (
  .venv\Scripts\python.exe -m pip install -q -U "yt-dlp[default]" >nul 2>&1
)

rem Crear el acceso directo de Canto (doble clic y se abre sin esta ventana)
if not exist "%USERPROFILE%\Desktop\Canto.lnk" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\crear-acceso.ps1"
  echo.
  echo   A partir de ahora abri Canto con el icono del Escritorio.
  echo.
)

.venv\Scripts\python.exe -m canto.servidor
pause
