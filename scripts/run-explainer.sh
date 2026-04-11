#!/usr/bin/env bash
# ============================================================
# Explainer - Watches the explainer log and displays it nicely
# ============================================================

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXPLAINER_LOG="$PROJECT_DIR/logs/explainer.log"
STATUS_FILE="$PROJECT_DIR/logs/status.json"

# Colors
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

clear

echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${CYAN}║       📖 CLAUDKIE - Live Explainer       ║${NC}"
echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}Waiting for agent to start...${NC}"
echo ""

# Wait for log file to exist
while [ ! -f "$EXPLAINER_LOG" ]; do
    sleep 1
done

# Function to show status
show_status() {
    if [ -f "$STATUS_FILE" ]; then
        local phase step total task errors fixes
        phase=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('phase','unknown'))" 2>/dev/null || echo "unknown")
        step=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('step',0))" 2>/dev/null || echo "0")
        total=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('total_steps',0))" 2>/dev/null || echo "0")
        task=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('current_task',''))" 2>/dev/null || echo "")
        errors=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('errors',0))" 2>/dev/null || echo "0")
        fixes=$(python3 -c "import json; d=json.load(open('$STATUS_FILE')); print(d.get('fixes',0))" 2>/dev/null || echo "0")
        
        echo -e "\r${BOLD}Phase: ${GREEN}$phase${NC} | Step: ${BLUE}$step/$total${NC} | Errors: ${YELLOW}$errors${NC} Fixed: ${GREEN}$fixes${NC}"
        if [ -n "$task" ]; then
            echo -e "  → ${CYAN}$task${NC}"
        fi
    fi
}

# Tail the explainer log with periodic status updates
tail -f "$EXPLAINER_LOG" &
TAIL_PID=$!

# Periodically show status
while kill -0 $TAIL_PID 2>/dev/null; do
    sleep 5
    echo -e "\n${BOLD}--- STATUS ---${NC}"
    show_status
    echo -e "${BOLD}--- --- ---${NC}\n"
done

wait $TAIL_PID 2>/dev/null
