#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# CLAUDKIE - Autonomous Game Builder Agent
# Usage: ./run.sh <spec.md>
# ============================================================

SPEC_FILE="${1:?Usage: ./run.sh <spec.md>}"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
GAME_DIR="$PROJECT_DIR/game"
LOG_DIR="$PROJECT_DIR/logs"
EXPLAINER_LOG="$LOG_DIR/explainer.log"
AGENT_LOG="$LOG_DIR/agent.log"
STATUS_FILE="$LOG_DIR/status.json"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ============================================================
# Pre-flight checks
# ============================================================
preflight() {
    echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════╗${NC}"
    echo -e "${BOLD}${CYAN}║     CLAUDKIE - Autonomous Game Agent     ║${NC}"
    echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════╝${NC}"
    echo ""

    # Check spec file exists
    if [ ! -f "$SPEC_FILE" ]; then
        echo -e "${RED}ERROR: Spec file '$SPEC_FILE' not found${NC}"
        exit 1
    fi
    echo -e "${GREEN}✓${NC} Spec file: $SPEC_FILE"

    # Check claude CLI
    if ! command -v claude &>/dev/null; then
        echo -e "${RED}ERROR: 'claude' CLI not found. Install with: npm install -g @anthropic-ai/claude-code${NC}"
        exit 1
    fi
    echo -e "${GREEN}✓${NC} Claude Code CLI found"

    # Check node
    if ! command -v node &>/dev/null; then
        echo -e "${RED}ERROR: Node.js not found${NC}"
        exit 1
    fi
    echo -e "${GREEN}✓${NC} Node.js $(node --version)"

    # Check tmux
    if ! command -v tmux &>/dev/null; then
        echo -e "${YELLOW}⚠${NC} tmux not found - running without split view"
        USE_TMUX=false
    else
        echo -e "${GREEN}✓${NC} tmux found"
        USE_TMUX=true
    fi

    echo ""
}

# ============================================================
# Setup directories & game scaffold
# ============================================================
setup() {
    echo -e "${BLUE}Setting up project...${NC}"

    mkdir -p "$LOG_DIR"
    mkdir -p "$GAME_DIR"

    # Initialize status
    cat > "$STATUS_FILE" <<EOF
{
    "phase": "initializing",
    "step": 0,
    "total_steps": 0,
    "current_task": "Setting up project",
    "started_at": "$(date -Iseconds)",
    "errors": 0,
    "fixes": 0
}
EOF

    # Copy game template if game dir is empty
    if [ ! -f "$GAME_DIR/package.json" ]; then
        echo -e "${BLUE}Scaffolding Three.js game template...${NC}"
        cp -r "$PROJECT_DIR/template/"* "$GAME_DIR/" 2>/dev/null || true
        cd "$GAME_DIR"
        npm install 2>&1 | tail -5
        cd "$PROJECT_DIR"
        echo -e "${GREEN}✓${NC} Game template ready"
    fi

    echo -e "${GREEN}✓${NC} Setup complete"
    echo ""
}

# ============================================================
# Launch the agent
# ============================================================
run_agent() {
    local spec_content
    spec_content=$(cat "$SPEC_FILE")

    local system_prompt
    system_prompt=$(cat "$PROJECT_DIR/CLAUDE.md")

    local prompt="$system_prompt

---

# GAME SPECIFICATION

$spec_content

---

BEGIN BUILDING THE GAME NOW. Follow the phased approach in your instructions.
Start by reading the spec carefully, then plan, then build phase by phase.
The game directory is at: $GAME_DIR
Logs directory is at: $LOG_DIR
Status file is at: $STATUS_FILE

IMPORTANT: After each phase, update $STATUS_FILE with your current progress.
IMPORTANT: After each major step, create/update $EXPLAINER_LOG with a human-readable explanation of what you just did and what you're doing next.
IMPORTANT: Run the dev server periodically to test. Fix any errors before moving on.
IMPORTANT: The game must run in browser with NO signups, NO loading screens. Just instant play."

    echo -e "${BOLD}${CYAN}Launching autonomous agent...${NC}"
    echo -e "${YELLOW}Spec: $SPEC_FILE${NC}"
    echo ""

    # Run claude in headless mode with full autonomy
    cd "$GAME_DIR"
    claude -p "$prompt" \
        --dangerously-skip-permissions \
        --output-format stream-json \
        --verbose \
        2>"$LOG_DIR/claude-stderr.log" | tee "$AGENT_LOG" | node "$PROJECT_DIR/scripts/stream-parser.js" "$EXPLAINER_LOG" "$STATUS_FILE"
}

# ============================================================
# Launch with tmux split (agent + explainer + game preview)
# ============================================================
run_with_tmux() {
    local session_name="claudkie"

    # Kill existing session if any
    tmux kill-session -t "$session_name" 2>/dev/null || true

    # Create new session with agent pane
    tmux new-session -d -s "$session_name" -x 200 -y 50

    # Pane 0: Agent raw terminal (main)
    tmux send-keys -t "$session_name" "cd '$PROJECT_DIR' && bash scripts/run-agent.sh '$SPEC_FILE'" Enter

    # Split horizontally - right side for explainer
    tmux split-window -h -t "$session_name" -p 35

    # Pane 1: Explainer / narrator
    tmux send-keys -t "$session_name" "cd '$PROJECT_DIR' && bash scripts/run-explainer.sh" Enter

    # Split right pane vertically - bottom for game preview URL
    tmux split-window -v -t "$session_name" -p 30

    # Pane 2: Dev server / game preview
    tmux send-keys -t "$session_name" "cd '$GAME_DIR' && sleep 10 && npx vite --host 2>&1" Enter

    # Set pane titles
    tmux select-pane -t "$session_name:0.0" -T "🤖 Agent"
    tmux select-pane -t "$session_name:0.1" -T "📖 Explainer"
    tmux select-pane -t "$session_name:0.2" -T "🎮 Game Server"

    # Focus on agent pane
    tmux select-pane -t "$session_name:0.0"

    # Attach
    tmux attach-session -t "$session_name"
}

# ============================================================
# Run without tmux (simple mode)
# ============================================================
run_simple() {
    echo -e "${YELLOW}Running in simple mode (no tmux)${NC}"
    echo -e "${YELLOW}Watch explainer: tail -f $EXPLAINER_LOG${NC}"
    echo ""
    run_agent
}

# ============================================================
# Main
# ============================================================
main() {
    preflight
    setup

    if [ "$USE_TMUX" = true ]; then
        run_with_tmux
    else
        run_simple
    fi
}

main
