# CLAUDKIE - Autonomous Game Builder

Takes a game spec (markdown file) and builds a complete, playable browser game using Three.js — with zero human intervention.

Created by **Vincent Perez** for the Vibe-a-telier hackathon.

## Quick Start

### Windows
```batch
run.bat sample-spec.md
```

### Linux/Mac
```bash
./run.sh sample-spec.md
```

Game auto-launches in browser when done. Each build goes to `builds/<spec-name>/`.

## Prerequisites

- **Node.js** (v18+)
- **Claude Code CLI** (`npm install -g @anthropic-ai/claude-code`)
- **Authenticated**: Run `claude` once to set up your API key or Bedrock config

## Architecture

```
  .\run.bat spec.md
       │
       ▼
  ┌──────────────────────────────────────┐
  │  Orchestrator (Node.js)              │
  │                                      │
  │  Phase 1: Guard Agent                │  ← Security scan + build plan
  │     └─ claude -p (stream-json)       │
  │                                      │
  │  Phase 2: PARALLEL BUILD             │
  │     ├─ Gameplay Agent ──► game.js    │  ← Mechanics, entities, scoring
  │     └─ Visual Agent ───► visuals.js  │  ← Effects, audio, HUD
  │                                      │
  │  Phase 3: Integrator Agent           │  ← Wire main.js, fix, polish
  │     └─ claude -p (stream-json)       │
  │                                      │
  │  Auto-launch Vite + browser          │
  └──────────────────────────────────────┘
       │
       ▼
  builds/<spec-name>/   ← delete to rebuild
```

All agent thinking, tool calls, and file writes stream live to the terminal.

## Files

| File | Purpose |
|------|---------|
| `run.bat` / `run.sh` | Entry point (Windows / Linux) |
| `scripts/orchestrator.js` | 3-phase parallel pipeline coordinator |
| `agents/guard.md` | Security + planning agent prompt |
| `agents/gameplay.md` | Gameplay builder agent prompt |
| `agents/visuals.md` | Visual/audio builder agent prompt |
| `agents/integrator.md` | Integration + fix agent prompt |
| `template/` | Default game scaffold (Three.js + Vite) |
| `sample-spec.md` | Example game spec |
| `CLAUDE.md` | Project documentation |

## Writing Specs

Specs can be vague or detailed — the builder fills in blanks creatively:

```markdown
# My Game
A 3D platformer where you jump between floating islands.
Warm sunset colors, ethereal atmosphere.
```

The agents figure out controls, mechanics, scoring, and visuals on their own.

### Tech Stack

By default, games are built with **Three.js + Vite**. You can request a different framework in your spec:

```markdown
# My Game
Tech: Phaser 3
A 2D side-scrolling platformer with pixel art style.
```

Supported: Three.js (default), Phaser, p5.js, Canvas2D, or anything npm-installable. If no tech is specified, Three.js is used.

## Changing Models

Edit `~/.claude/settings.json`:
```json
"ANTHROPIC_MODEL": "us.anthropic.claude-sonnet-4-6"
```

Options: `claude-sonnet-4-6` (fast) or `claude-opus-4-20250514-v1:0` (smarter, slower)
