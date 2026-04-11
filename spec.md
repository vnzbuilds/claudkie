# 🌾 Neon Harvest

## A Pixel Farming Simulation Game

Build a browser-based pixel farming game inspired by Stardew Valley. The game must be simple, visually appealing, and immediately playable.

---

## 🎯 OBJECTIVE

Create a top-down 3D farming game where the player manages a small farm by planting, watering, and harvesting crops to earn points.

---

## 🧩 CORE FEATURES

### 1. Player System
- A controllable player character
- Movement in 4 directions (up, down, left, right)
- Smooth grid-based movement

### 2. Tile System (CRITICAL)
- Grid-based farm (minimum 10x10 tiles)
- Each tile has a state:
  - EMPTY
  - TILLED
  - PLANTED
  - GROWING_STAGE_1
  - GROWING_STAGE_2
  - READY_TO_HARVEST

### 3. Farming Mechanics
- Player can:
  - Till soil (convert EMPTY → TILLED)
  - Plant seeds (TILLED → PLANTED)
  - Water crops (accelerates or enables growth)
  - Harvest crops (READY → EMPTY + reward)

### 4. Crop Growth System
- Crops grow over time (time-based, not frame-based)
- Minimum of 3 growth stages
- Visual change per stage

### 5. Scoring System
- Player earns points or coins per harvest
- Optional combo system:
  - Consecutive harvests increase multiplier

---

## 🎮 CONTROLS

- WASD or Arrow Keys → Move
- SPACE → Interact (context-sensitive)
- ENTER → Start / Restart game

---

## 🎨 VISUAL STYLE

- Pixel-art style (top-down perspective)
- Grid clearly visible
- Neon-accent palette:
  - Greens, pinks, purples
- Simple but clear sprites:
  - Player
  - Crops (multiple stages)
  - Tiles (different states)

---

## ✨ EFFECTS (HIGH IMPACT)

- Particle burst when harvesting
- Subtle animation when crops grow
- Optional:
  - Screen shake on harvest
  - Glow effects

---

## 🖥️ UI REQUIREMENTS

Display:
- Score / Coins
- Current tool or action (optional)
- Game state:
  - Title Screen
  - Playing
  - Game Over / Restart

---

## 🕹️ GAME FLOW

1. Title Screen appears
2. Player presses ENTER to start
3. Gameplay begins
4. Player farms continuously
5. Optional:
   - Game over condition OR endless mode
6. ENTER restarts the game

---

## ⚙️ TECHNICAL REQUIREMENTS

- Must run in browser instantly
- Single HTML file output
- Use:
  - HTML + CSS + JavaScript
  - Canvas API (preferred)
- No external build tools required at runtime
- No login, no loading screens

---

## 🚀 PERFORMANCE

- Target 60 FPS
- Lightweight rendering
- Efficient update loop (requestAnimationFrame)

---

## 🧠 IMPLEMENTATION PRIORITY

Agents should prioritize in this order:

1. Basic grid rendering
2. Player movement
3. Tile state system
4. Interaction mechanics
5. Crop growth logic
6. UI display
7. Visual polish (particles, animations)

---

## 🎭 DEMO REQUIREMENTS

The system must clearly show progress:
- Rendering grid
- Adding player
- Implementing farming actions
- Adding crop growth
- Final playable game

---

## ✅ SUCCESS CRITERIA

The game is considered complete if:
- Player can move
- Player can farm (till, plant, water, harvest)
- Crops visibly grow over time
- Score increases
- Game runs smoothly in browser

---

## 🧪 BONUS FEATURES (OPTIONAL)

- Inventory system (seeds count)
- Multiple crop types
- Day/night cycle
- Expanding farm grid
- Sound effects