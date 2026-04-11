@echo off
REM ============================================================
REM CLAUDKIE - Autonomous Game Builder (Windows)
REM Usage: run.bat <spec.md>
REM Created by Vincent Perez
REM ============================================================

if "%~1"=="" (
    echo Usage: run.bat ^<spec.md^>
    exit /b 1
)

set SPEC_FILE=%~f1
set PROJECT_DIR=%~dp0

REM Check prerequisites
where claude >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: claude CLI not found. Install: npm install -g @anthropic-ai/claude-code
    exit /b 1
)

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found
    exit /b 1
)

if not exist "%SPEC_FILE%" (
    echo ERROR: Spec file '%SPEC_FILE%' not found
    exit /b 1
)

cd /d "%PROJECT_DIR%"
node scripts\orchestrator.js "%SPEC_FILE%"
