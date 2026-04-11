#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Run Agent - Wrapper for tmux pane
# ============================================================

SPEC_FILE="${1:?Usage: run-agent.sh <spec.md>}"
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GAME_DIR="$PROJECT_DIR/game"
LOG_DIR="$PROJECT_DIR/logs"
EXPLAINER_LOG="$LOG_DIR/explainer.log"
STATUS_FILE="$LOG_DIR/status.json"

mkdir -p "$LOG_DIR"

# Initialize logs
echo "=== CLAUDKIE Agent Started $(date) ===" > "$EXPLAINER_LOG"
cat > "$STATUS_FILE" <<EOF
{"phase":"starting","step":0,"total_steps":0,"current_task":"Initializing","started_at":"$(date -Iseconds)","errors":0,"fixes":0}
EOF

# Read spec
spec_content=$(cat "$SPEC_FILE")

# Read system prompt
system_prompt=$(cat "$PROJECT_DIR/CLAUDE.md")

# Build the full prompt
prompt="$system_prompt

---

# GAME SPECIFICATION

$spec_content

---

BEGIN BUILDING THE GAME NOW. Follow the phased approach in your instructions.
The game project is already scaffolded at the current directory with Three.js and Vite.
- package.json, vite.config.js, index.html, and src/main.js are ready.
- npm dependencies are already installed.
- Modify src/main.js and add new files as needed.
- Run 'npx vite --host' to test (it will be running on another pane).

IMPORTANT: After each phase, update $STATUS_FILE with your progress JSON.
IMPORTANT: After each major step, append to $EXPLAINER_LOG with what you did and what's next.
IMPORTANT: The game must run in browser with NO signups, NO loading screens.
IMPORTANT: Make it VISUALLY STUNNING - use post-processing, particles, good lighting.
IMPORTANT: Test your changes by checking for build errors regularly."

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║       🤖 CLAUDKIE Agent Running          ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "Spec: $SPEC_FILE"
echo "Game dir: $GAME_DIR"
echo ""

cd "$GAME_DIR"

# Run claude autonomously
claude -p "$prompt" \
    --dangerously-skip-permissions \
    --verbose \
    2>"$LOG_DIR/claude-stderr.log"

echo ""
echo "=== Agent completed at $(date) ==="
