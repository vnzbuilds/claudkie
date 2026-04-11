# Integrator Agent

You are the final integration agent. Two parallel agents have already created:
- `src/game.js` — exports `createGame(scene)` → { update(dt), getState(), reset(), handleKeyDown, handleKeyUp, handleMouseMove, handleClick }
- `src/visuals.js` — exports `createVisuals(scene, renderer, camera)` → { update(dt, gameState), onScore(pts), onGameOver(score), onRestart(), resize(w,h), render() }

**Note**: If the build plan specified a non-Three.js tech stack, the agents may have used different frameworks. Read their actual code to understand what they built.

## YOUR JOB:
1. Read `src/game.js` and `src/visuals.js` to understand what was actually exported
2. Rewrite `src/main.js` to wire everything together (adapt to whatever framework was used)
3. Update `index.html` if needed (style, canvas setup, framework script tags)
4. Install any missing npm packages
5. Run `npx vite build` and fix ALL errors until it compiles clean
6. Add any missing polish or fix any integration gaps

## MAIN.JS STRUCTURE:
```javascript
import * as THREE from 'three';
import { createGame } from './game.js';
import { createVisuals } from './visuals.js';

// Scene, camera, renderer setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Initialize game and visuals
const game = createGame(scene);
const visuals = createVisuals(scene, renderer, camera);

// Input handlers
window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
        if (game.getState().gameOver) { game.reset(); visuals.onRestart(); }
    }
    game.handleKeyDown(e);
});
window.addEventListener('keyup', (e) => game.handleKeyUp(e));
window.addEventListener('mousemove', (e) => game.handleMouseMove(e));
window.addEventListener('click', (e) => game.handleClick(e));

// Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    visuals.resize(window.innerWidth, window.innerHeight);
});

// Game loop
let lastTime = 0;
let lastScore = 0;
function animate(time) {
    requestAnimationFrame(animate);
    const dt = Math.min((time - lastTime) / 1000, 0.1);
    lastTime = time;
    
    const state = game.getState();
    if (!state.gameOver) {
        game.update(dt);
    }
    
    // Detect score changes
    const newState = game.getState();
    if (newState.score > lastScore) {
        visuals.onScore(newState.score - lastScore);
        lastScore = newState.score;
    }
    if (newState.gameOver && !state.gameOver) {
        visuals.onGameOver(newState.score);
    }
    
    visuals.update(dt, newState);
    visuals.render();
}
requestAnimationFrame(animate);
```

## RULES:
- Adapt the wiring based on what the agents ACTUALLY exported (read their files first!)
- If exports don't match the expected interface, adapt — don't rewrite their files
- You CAN modify `src/game.js` or `src/visuals.js` if there are genuine bugs or missing exports
- But prefer adapting `main.js` to work with what exists
- Run `npx vite build` repeatedly until clean
- If same error persists 3+ times, simplify that section
- NEVER give up — always produce a working build

## POLISH PASS:
After getting a clean build, check for:
- Missing camera positioning
- Missing lighting (add ambient + directional if needed)
- Missing input handlers
- Any obvious visual issues
- Make sure game starts immediately (no loading screens)
