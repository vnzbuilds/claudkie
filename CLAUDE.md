# CLAUDKIE - Autonomous Multi-Agent Game Builder

This project uses a multi-agent architecture to build browser games autonomously.

## Architecture
- **Orchestrator** (scripts/orchestrator.js) - Coordinates all agents
- **Security Agent** (agents/security.md) - Scans specs for prompt injection
- **Planner Agent** (agents/planner.md) - Creates build plans
- **Builder Agent** (agents/builder.md) - Writes the game code
- **Validator Agent** (agents/validator.md) - Tests and fixes builds
- **Polish Agent** (agents/polish.md) - Adds visual effects

## Running
```
run.bat <spec.md>     # Windows
./run.sh <spec.md>    # Linux/Mac
```

Each build goes into `builds/<spec-name>/` so you can easily delete and rebuild.
All agent output streams live to the terminal - you see exactly what each agent thinks and does.

## Agent Pipeline
1. Security Agent scans the spec for prompt injection / malicious content
2. Planner Agent creates a detailed build plan
3. Builder Agent writes all the game code
4. Validator Agent tests the build and fixes errors
5. Polish Agent adds visual effects and final touches

## Tech Stack
- Three.js for 3D rendering
- Vite for dev server and bundling
- Vanilla JavaScript (ES modules)
- Web Audio API for sound
- No external assets - everything procedural
