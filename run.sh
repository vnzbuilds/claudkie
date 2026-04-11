#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# CLAUDKIE - Multi-Agent Autonomous Game Builder
# Usage: ./run.sh <spec.md>
# 
# Builds go into builds/<spec-name>/ for easy cleanup.
# All agent output streams live to the terminal.
# ============================================================

SPEC_FILE="${1:?Usage: ./run.sh <spec.md>}"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ============================================================
# Pre-flight checks
# ============================================================
echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${CYAN}║  CLAUDKIE - Multi-Agent Game Builder     ║${NC}"
echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════╝${NC}"
echo ""

if [ ! -f "$SPEC_FILE" ]; then
    echo -e "${RED}ERROR: Spec file '$SPEC_FILE' not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓${NC} Spec file: $SPEC_FILE"

if ! command -v claude &>/dev/null; then
    echo -e "${RED}ERROR: 'claude' CLI not found. Install: npm install -g @anthropic-ai/claude-code${NC}"
    exit 1
fi
echo -e "${GREEN}✓${NC} Claude Code CLI found"

if ! command -v node &>/dev/null; then
    echo -e "${RED}ERROR: Node.js not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓${NC} Node.js $(node --version)"

echo ""
echo -e "${BOLD}Launching Multi-Agent Orchestrator...${NC}"
echo ""

cd "$PROJECT_DIR"
node scripts/orchestrator.js "$SPEC_FILE"

# Derive build name
SPEC_NAME="$(basename "$SPEC_FILE" .md)"
echo ""
echo -e "${GREEN}BUILD COMPLETE${NC}"
echo -e "Game folder: builds/${SPEC_NAME}/"
echo -e "To play: cd builds/${SPEC_NAME} && npx vite --host"
