@echo off
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"
start "islandX log-server" cmd /k "node scripts\log-server.js"
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:4173"
