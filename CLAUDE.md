# CLAUDKIE - Autonomous Multi-Agent Game Builder

This project uses a multi-agent architecture to build browser games autonomously.

## Architecture
- **Orchestrator** (scripts/orchestrator.js) - Coordinates the 3-phase parallel pipeline
- **Guard Agent** (agents/guard.md) - Security scan + build planning with file assignments
- **Gameplay Agent** (agents/gameplay.md) - Game mechanics, entities, physics, scoring → src/game.js
- **Visual Agent** (agents/visuals.md) - Effects, particles, audio, HUD → src/visuals.js
- **Integrator Agent** (agents/integrator.md) - Wires together, builds, fixes errors, polishes

## Running
```
run.bat <spec.md>     # Windows
./run.sh <spec.md>    # Linux/Mac
```

Each build goes into `builds/<spec-name>/` so you can easily delete and rebuild.
All agent output streams live to the terminal - you see exactly what each agent thinks and does.
Game auto-launches in browser when build completes.

## Agent Pipeline
1. Guard Agent scans the spec for prompt injection + creates a build plan with file assignments
2. Gameplay Agent + Visual Agent run IN PARALLEL — each owns specific files, no conflicts
3. Integrator Agent wires main.js, runs `vite build`, fixes errors, adds final polish

## Tech Stack
- **Default**: Three.js for 3D rendering (spec can override with Phaser, p5.js, Canvas2D, etc.)
- Vite for dev server and bundling
- Vanilla JavaScript (ES modules)
- Web Audio API for sound
- No external assets - everything procedural
