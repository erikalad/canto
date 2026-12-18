' Canto: abre el programa sin ventana negra y muestra la pantalla como una app.
Option Explicit
Dim sh, fso, dir, py, url, i, req, inst
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
url = "http://localhost:8765"
py = dir & "\.venv\Scripts\pythonw.exe"

' Si falta instalar o hay algo nuevo, abrimos el instalador (esa vez sí con ventana).
If Not fso.FileExists(py) Or Not IgualContenido(dir & "\requirements.txt", dir & "\.venv\instalado.txt") Then
  sh.Run """" & dir & "\iniciar.bat""", 1, False
  WScript.Quit
End If

If Not Responde() Then
  sh.CurrentDirectory = dir
  sh.Environment("Process")("CANTO_SIN_NAVEGADOR") = "1"
  sh.Environment("Process")("CANTO_AUTOAPAGAR") = "1"
  sh.Run """" & py & """ -m canto.servidor", 0, False
  sh.Run """" & py & """ -m pip install -q -U ""yt-dlp[default]""", 0, False
  For i = 1 To 80
    WScript.Sleep 250
    If Responde() Then Exit For
  Next
End If

On Error Resume Next
sh.Run "msedge --app=" & url & " --window-size=1360,920", 1, False
If Err.Number <> 0 Then
  Err.Clear
  sh.Run "chrome --app=" & url & " --window-size=1360,920", 1, False
  If Err.Number <> 0 Then
    Err.Clear
    sh.Run url, 1, False
  End If
End If

Function Responde()
  On Error Resume Next
  Set req = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  req.setTimeouts 500, 500, 500, 500
  req.Open "GET", url & "/api/latido", False
  req.Send
  Responde = (Err.Number = 0)
  If Responde Then Responde = (req.Status = 200)
  Err.Clear
End Function

Function IgualContenido(a, b)
  IgualContenido = False
  If Not fso.FileExists(a) Or Not fso.FileExists(b) Then Exit Function
  IgualContenido = (fso.OpenTextFile(a).ReadAll() = fso.OpenTextFile(b).ReadAll())
End Function
