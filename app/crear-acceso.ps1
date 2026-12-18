# Crea el acceso directo "Canto" en el Escritorio y en el menú Inicio.
$carpeta = Split-Path -Parent $PSScriptRoot
$sh = New-Object -ComObject WScript.Shell
$destinos = @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))
foreach ($d in $destinos) {
  $acceso = $sh.CreateShortcut((Join-Path $d 'Canto.lnk'))
  $acceso.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $acceso.Arguments = '"' + (Join-Path $PSScriptRoot 'Canto.vbs') + '"'
  $acceso.WorkingDirectory = $carpeta
  $acceso.IconLocation = (Join-Path $PSScriptRoot 'icono.ico')
  $acceso.Description = 'Canto: karaoke con voz guía'
  $acceso.Save()
}
Write-Host '  Listo: Canto está en tu Escritorio y en el menú Inicio.'
