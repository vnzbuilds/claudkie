param(
    [Parameter(Mandatory=$true)][string]$SpecFile,
    [Parameter(Mandatory=$true)][string]$ProjectDir,
    [Parameter(Mandatory=$true)][string]$GameDir,
    [Parameter(Mandatory=$true)][string]$LogDir
)

$ErrorActionPreference = "Stop"

$ExplainerLog = Join-Path $LogDir "explainer.log"
$StatusFile = Join-Path $LogDir "status.json"
$ClaudeStderr = Join-Path $LogDir "claude-stderr.log"
$ClaudeMd = Join-Path $ProjectDir "CLAUDE.md"

# Initialize logs
$timestamp = Get-Date -Format "o"
"=== CLAUDKIE Agent Started $(Get-Date) ===" | Out-File -FilePath $ExplainerLog -Encoding utf8
@"
{"phase":"starting","step":0,"total_steps":0,"current_task":"Initializing","started_at":"$timestamp","errors":0,"fixes":0}
"@ | Out-File -FilePath $StatusFile -Encoding utf8

# Read inputs
$specContent = Get-Content -Path $SpecFile -Raw
$systemPrompt = Get-Content -Path $ClaudeMd -Raw

# Build prompt
$prompt = @"
$systemPrompt

---

# GAME SPECIFICATION

$specContent

---

BEGIN BUILDING THE GAME NOW. Follow the phased approach in your instructions.
The game project is already scaffolded at the current directory with Three.js and Vite.
- package.json, vite.config.js, index.html, and src/main.js are ready.
- npm dependencies are already installed.
- Modify src/main.js and add new files as needed.
- The Vite dev server is already running on port 5173.

IMPORTANT: After each phase, update $StatusFile with your progress JSON.
IMPORTANT: After each major step, append to $ExplainerLog with what you did and what's next.
IMPORTANT: The game must run in browser with NO signups, NO loading screens.
IMPORTANT: Make it VISUALLY STUNNING - use post-processing, particles, good lighting.
IMPORTANT: Test your changes by checking for build errors regularly.
"@

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "   CLAUDKIE Autonomous Agent Running" -ForegroundColor Cyan  
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Spec: $SpecFile" -ForegroundColor Yellow
Write-Host "Game: $GameDir" -ForegroundColor Yellow
Write-Host "Logs: $LogDir" -ForegroundColor Yellow
Write-Host ""

# Start explainer watcher in background
$explainerJob = Start-Job -ScriptBlock {
    param($logFile)
    while ($true) {
        if (Test-Path $logFile) {
            Get-Content $logFile -Tail 1 -Wait | ForEach-Object {
                Write-Host "[EXPLAINER] $_" -ForegroundColor DarkCyan
            }
        }
        Start-Sleep -Seconds 1
    }
} -ArgumentList $ExplainerLog

# Run Claude autonomously
Set-Location $GameDir
try {
    claude -p $prompt --dangerously-skip-permissions --verbose 2>$ClaudeStderr
} catch {
    Write-Host "Agent encountered an error: $_" -ForegroundColor Red
    $_ | Out-File -Append -FilePath $ExplainerLog
}

# Cleanup
Stop-Job $explainerJob -ErrorAction SilentlyContinue
Remove-Job $explainerJob -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "=== Agent completed at $(Get-Date) ===" -ForegroundColor Green
