@echo off
REM ============================================================
REM CLAUDKIE - Autonomous Game Builder Agent (Windows)
REM Usage: run.bat <spec.md>
REM ============================================================

if "%~1"=="" (
    echo Usage: run.bat ^<spec.md^>
    exit /b 1
)

set SPEC_FILE=%~1
set PROJECT_DIR=%~dp0
set GAME_DIR=%PROJECT_DIR%game
set LOG_DIR=%PROJECT_DIR%logs

echo ======================================
echo   CLAUDKIE - Autonomous Game Agent
echo ======================================
echo.

REM Check spec file
if not exist "%SPEC_FILE%" (
    echo ERROR: Spec file '%SPEC_FILE%' not found
    exit /b 1
)
echo [OK] Spec file: %SPEC_FILE%

REM Check claude
where claude >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: claude CLI not found
    exit /b 1
)
echo [OK] Claude Code CLI found

REM Setup
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"
if not exist "%GAME_DIR%" (
    echo Setting up game template...
    xcopy /E /I /Y "%PROJECT_DIR%template" "%GAME_DIR%" >nul
    cd /d "%GAME_DIR%"
    call npm install
    cd /d "%PROJECT_DIR%"
)

echo.
echo Starting agent and dev server...
echo.

REM Start dev server in background
start "GameServer" cmd /c "cd /d "%GAME_DIR%" && npx vite --host"

REM Wait a moment for server to start
timeout /t 3 /nobreak >nul

REM Run the agent
cd /d "%GAME_DIR%"

REM Build prompt from spec + CLAUDE.md
powershell -ExecutionPolicy Bypass -File "%PROJECT_DIR%scripts\run-agent.ps1" "%SPEC_FILE%" "%PROJECT_DIR%" "%GAME_DIR%" "%LOG_DIR%"

echo.
echo === Agent completed ===
pause
