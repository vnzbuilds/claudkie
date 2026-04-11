# CLAUDKIE - Autonomous Multi-Agent Game Builder

This project uses a multi-agent architecture to build browser games autonomously.

## Architecture
- **Orchestrator** (scripts/orchestrator.js) - Coordinates the 2-agent pipeline
- **Guard Agent** (agents/guard.md) - Security scan + build planning in one pass
- **Builder Agent** (agents/builder.md) - Writes code, tests, fixes, and polishes

## Running
```
run.bat <spec.md>     # Windows
./run.sh <spec.md>    # Linux/Mac
```

Each build goes into `builds/<spec-name>/` so you can easily delete and rebuild.
All agent output streams live to the terminal - you see exactly what each agent thinks and does.
Game auto-launches in browser when build completes.

## Agent Pipeline
1. Guard Agent scans the spec for prompt injection + creates a build plan
2. Builder Agent writes all game code, self-tests with `npx vite build`, fixes errors, adds polish

## Tech Stack
- Three.js for 3D rendering
- Vite for dev server and bundling
- Vanilla JavaScript (ES modules)
- Web Audio API for sound
- No external assets - everything procedural
