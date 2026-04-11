# Space Dodger 3D

## Overview
Build a 3D space-themed dodging game where the player controls a spaceship flying through an asteroid field.

## Core Mechanics
- Player controls a spaceship that moves left/right/up/down using WASD or arrow keys
- Asteroids continuously fly toward the player from the distance
- The spaceship automatically flies forward (endless runner style)
- Dodging asteroids earns points (1 point per asteroid passed)
- Hitting an asteroid ends the game

## Visual Requirements
- Starfield background with twinkling stars
- Asteroids should be irregular shaped rocks with slight rotation
- Spaceship should have a glowing engine trail (particle effect)
- Screen shake on near-misses
- Bloom/glow effect on the spaceship and stars
- Speed lines effect as you go faster
- The game gets progressively faster

## UI
- Score counter in top-left
- "WASD to move" instructions that fade after 3 seconds
- Game over screen with final score and "Press SPACE to restart"
- No loading screen - game starts immediately

## Audio
- Use Web Audio API for simple synthesized sounds:
  - Whoosh sound for near-misses
  - Explosion sound on collision
  - Background ambient space hum

## Technical
- Use Three.js
- 60fps minimum
- No external assets - generate everything procedurally
- Mobile-responsive (touch controls as bonus)
