@echo off
setlocal
set "PORT=8765"
set "URL=http://127.0.0.1:%PORT%/web/"
set "SCRIPT_DIR=%~dp0"
set "SERVER_PS1=%SCRIPT_DIR%server.ps1"

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
    start "FontaneDiRoma Server" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File "%SERVER_PS1%" -Port %PORT%
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(8); while ((Get-Date) -lt $deadline) { try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { Start-Sleep -Milliseconds 150 } }; exit 1"
)

start "" "%URL%"
endlocal
