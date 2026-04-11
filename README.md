# CLAUDKIE - Autonomous Game Builder Agent

An autonomous agent that takes a game specification (markdown file) and builds a complete, visually stunning browser game using Three.js — with zero human intervention.

Built for the Vibe-a-telier hackathon.

## Quick Start

### Windows
```batch
run.bat sample-spec.md
```

### Linux/Mac
```bash
chmod +x run.sh
./run.sh sample-spec.md
```

## Prerequisites

- **Node.js** (v18+)
- **Claude Code CLI** (`npm install -g @anthropic-ai/claude-code`)
- **Authenticated**: Run `claude /login` before the demo
- (Optional) **tmux** for split-screen view on Linux/Mac

## Architecture

```
┌──────────────────────────────────────────┐
│              run.sh / run.bat            │
│         (Entry point + setup)            │
└──────────┬───────────────────────────────┘
           │
    ┌──────▼──────┐     ┌─────────────┐
    │  Claude Code │────▶│  Game Dir   │
    │  (Headless)  │     │  Three.js   │
    │  Autonomous  │     │  + Vite     │
    └──────┬──────┘     └──────┬──────┘
           │                    │
    ┌──────▼──────┐     ┌──────▼──────┐
    │  Explainer  │     │  Dev Server │
    │  Log/UI     │     │  Port 5173  │
    └─────────────┘     └─────────────┘
```

## How It Works

1. **run.sh** reads the markdown spec file
2. Scaffolds a Three.js + Vite project from the template
3. Launches Claude Code in headless mode (`--dangerously-skip-permissions`)
4. Claude autonomously:
   - Reads and understands the spec
   - Plans the game architecture  
   - Builds it phase by phase
   - Tests for errors and self-corrects
   - Updates the explainer log
5. A live dev server shows the game building in real-time
6. The explainer panel narrates what the agent is doing

## Files

| File | Purpose |
|------|---------|
| `run.sh` / `run.bat` | Entry point |
| `CLAUDE.md` | System prompt / agent instructions |
| `template/` | Three.js + Vite game scaffold |
| `scripts/run-agent.sh` | Agent launcher (tmux pane) |
| `scripts/run-agent.ps1` | Agent launcher (Windows) |
| `scripts/run-explainer.sh` | Live explainer display |
| `scripts/stream-parser.js` | Parses Claude's JSON stream |
| `sample-spec.md` | Example game spec for testing |

## Judging Criteria Optimization

- **Agent efficiency**: Phased approach with self-testing and error recovery
- **Explanation quality**: Real-time explainer log with phase/step tracking
- **Visual quality**: Template includes shadows, post-processing, particles
- **Game performance**: 60fps target, object pooling, instanced meshes
