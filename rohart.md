# Neon Pong Royale

## Game Concept
A fast-paced, single-player Pong game with a twist — the ball accelerates over time and spawns clones. The player controls a paddle on the left and must survive as long as possible against an AI opponent that gets smarter over time.

## Gameplay Mechanics
- Player controls left paddle with W/S or Up/Down arrows
- AI controls right paddle with adaptive difficulty
- Ball speeds up by 5% every 10 seconds
- Every 30 seconds, a second ball spawns (max 3 balls)
- Score 1 point when the AI misses
- Lose 1 life when you miss (3 lives total)
- Power-ups occasionally float across the field: paddle size increase, slow-mo, shield

## Visual Style
- Dark background (#0a0a0f) with a neon grid floor effect
- Paddles glow with a bright cyan trail
- Balls leave a magenta comet trail
- Score displayed in large glowing text at the top
- Screen flash on score/loss events
- Particle burst when ball hits paddle or wall

## Controls
- W/S or Arrow Up/Down: Move paddle
- Space: Pause/Resume
- Enter: Restart after game over

## Features
1. Smooth paddle movement with acceleration/deceleration
2. Ball physics with proper angle reflection based on paddle hit position
3. AI opponent with difficulty scaling
4. Multi-ball mechanic (up to 3 simultaneous balls)
5. Power-up system (bigger paddle, slow-mo, shield)
6. Particle effects on impacts
7. Neon glow rendering with trails
8. Score HUD with lives display
9. Game over screen with restart

## Technical Requirements
- Canvas2D, single index.html
- 60fps smooth animation
- Responsive canvas sizing
- No external dependencies