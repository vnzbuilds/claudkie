@echo off
REM ============================================================
REM CLAUDKIE - Multi-Agent Autonomous Game Builder (Windows)
REM Usage: run.bat <spec.md>
REM ============================================================

if "%~1"=="" (
    echo Usage: run.bat ^<spec.md^>
    exit /b 1
)

set SPEC_FILE=%~f1
set PROJECT_DIR=%~dp0

echo.
echo ==================================================
echo   CLAUDKIE - Multi-Agent Autonomous Game Builder
echo ==================================================
echo.

REM Check prerequisites
where claude >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: claude CLI not found. Install: npm install -g @anthropic-ai/claude-code
    exit /b 1
)
echo [OK] Claude Code CLI found

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found
    exit /b 1
)
echo [OK] Node.js found

if not exist "%SPEC_FILE%" (
    echo ERROR: Spec file '%SPEC_FILE%' not found
    exit /b 1
)
echo [OK] Spec file: %SPEC_FILE%

echo.
echo Launching Multi-Agent Orchestrator...
echo ==================================================
echo.
cd /d "%PROJECT_DIR%"
node scripts\orchestrator.js "%SPEC_FILE%"

REM Derive build name from spec file
for %%F in ("%SPEC_FILE%") do set SPEC_NAME=%%~nF
set BUILD_DIR=%PROJECT_DIR%builds\%SPEC_NAME%

echo.
echo ==================================================
echo   BUILD COMPLETE
echo   Game folder: builds\%SPEC_NAME%\
echo   To play: cd builds\%SPEC_NAME% ^&^& npx vite --host
echo ==================================================
pause
