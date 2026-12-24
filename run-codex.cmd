@echo off
setlocal EnableExtensions EnableDelayedExpansion

set "PROJECT_DIR=%~dp0"
if "!PROJECT_DIR:~-1!"=="\" set "PROJECT_DIR=!PROJECT_DIR:~0,-1!"

set "CODEX_EXE="
for /f "delims=" %%I in ('where codex 2^>nul') do if not defined CODEX_EXE set "CODEX_EXE=%%I"
if not defined CODEX_EXE (
    for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'OpenAI\Codex\bin') -Filter codex.exe -Recurse -ErrorAction SilentlyContinue ^| Sort-Object LastWriteTime -Descending ^| Select-Object -First 1 -ExpandProperty FullName"`) do if not defined CODEX_EXE set "CODEX_EXE=%%I"
)

if not defined CODEX_EXE (
    echo [ERROR] Codex CLI was not found. Install it or add it to PATH.
    pause
    exit /b 1
)

rem When run inside Herdr, start Codex in this pane.
if "%HERDR_ENV%"=="1" (
    cd /d "!PROJECT_DIR!"
    "!CODEX_EXE!" --model gpt-6.2-sol -c model_reasoning_effort=high --sandbox workspace-write "Read .agents/agents/coordinator.md, AGENTS.md, GEMINI.md, GDD_draft.md, and applicable skills. Act as the islandX coordinator and use the Codex model mapping in .agents/skills/herdr-orchestration/SKILL.md." %*
    if errorlevel 1 pause
    exit /b !ERRORLEVEL!
)

set "HERDR_BIN=%LOCALAPPDATA%\Programs\Herdr\bin\herdr.exe"
if not exist "!HERDR_BIN!" set "HERDR_BIN=herdr"

if not exist "!HERDR_BIN!" (
    where herdr >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Herdr binary not found. Install Herdr before starting Codex here.
        pause
        exit /b 1
    )
)

powershell -NoProfile -ExecutionPolicy Bypass -File "!PROJECT_DIR!\.agents\herdr-launch.ps1" -ProjectDir "!PROJECT_DIR!" -WorkspaceLabel "islandX-Codex" -Launcher "run-codex.cmd"

where wt.exe >nul 2>&1
if not errorlevel 1 (
    start "" wt.exe -d "!PROJECT_DIR!" --title "Herdr Codex - islandX" "!HERDR_BIN!"
    exit /b 0
)

cd /d "!PROJECT_DIR!"
"!HERDR_BIN!"
if errorlevel 1 pause
exit /b !ERRORLEVEL!
