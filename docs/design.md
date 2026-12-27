# Flappy Bird Design Document

## Overview

This project is a single-page Flappy Bird game built with `Vite`, `TypeScript`, and `HTML5 Canvas`.

The game supports two modes:

- **Story mode** with 20 levels
- **Infinite mode** with four fixed difficulty presets
- **Cosmetic bird skins** with a default bird and a bee option

The design goal is a game that feels cute, festive, smooth, approachable, premium, and easy to deploy as a static site.

## Gameplay

### Core loop

- The world scrolls left to simulate forward movement.
- The player starts each run with `Space`, `Enter`, click, or tap, then sees a `3-2-1` countdown before motion begins; the bird hovers during the intro and auto-flaps upward when play starts (`AUTO_FLAP_ON_START`).
- The player presses `Space`, mouse-down, or taps to flap upward during gameplay.
- Gravity pulls the bird down when not flapping.
- Passing a pipe (bird center passing pipe center) increases score.
- Hitting a pipe or the ground causes failure.
- Hitting the top of the screen does **not** fail the run; the bird is clamped to the top border.
- The first pipe is intentionally brought in sooner than later obstacles so the opening seconds feel less empty.

### Story mode

- 20 levels
- 30 seconds per level
- Difficulty ramps over time by tightening gaps, increasing speed, reducing spacing, and enabling moving pipes later in the campaign

### Infinite mode

- Difficulties: Easy, Medium, Hard, Impossible
- Endless play
- Random rewards can spawn in pipe gaps:
  - **Multiplier**: temporary `2x` or `3x` score
  - **Shield**: blocks one pipe collision
  - **Slow motion**: halves the run speed temporarily
  - **Shrink**: reduces both the bird's visual size and hitbox temporarily

### Cosmetics

- The start screen exposes a quick skin switch.
- Players can cycle between the default bird and a bee skin without leaving the main menu.
- The selected skin is cosmetic only and persists in `localStorage`.

## Physics Design

The physics live in a pure, DOM-free module (`src/engine/Physics.ts`) covered by unit tests (`tests/physics.test.ts`).

- **Sub-stepped 120 Hz simulation:** `GameLoop` caps frame delta at `SIM_MAX_FRAME_DT` (0.1 s) and splits each frame into equal sub-steps of at most `SIM_MAX_STEP` (1/120 s) so jump arcs stay consistent across 30, 60, and 144 Hz displays.
- **Apex hang and fall gravity:** Gravity eases to `0.6x` near the apex (`|velocity| < 0.9`) and increases to `1.15x` while falling, keeping jump height readable and forgiving.
- **Nose-up hold rotation:** Target pitch stays pitched up until velocity exceeds `ROTATION_DIVE_VELOCITY` (2.4 px/frame), then smoothly tilts nose-down via frame-rate independent exponential smoothing (`approachExp`).
- **Ellipse bird collider:** Pipe and ground collisions use an ellipse fitted to ~85% of the visible bird body so corner near-misses don't trigger unfair deaths. Rewards keep a generous AABB pickup box.
- **Art-aligned pipe hitboxes:** Pipe collision boxes include both bodies and caps (`getPipeHitboxes`), and `pipe-cap.svg` is offset inward by `CAP_ART_INSET` (4 px) so the visible rim aligns with the hitbox edge.
- **Reachable gap generation:** `PipeManager` constrains each new pipe's gap center to `getReachableGapRange(...)` based on pipe spacing, base scroll speed, gap slack, and oscillation range so consecutive gaps remain physically reachable even on Hard, Impossible, and late story levels.
- **Death fall:** On death, the bird pops slightly upward (pipe hit) or drops straight (ground hit) under heavier gravity, rotates nose-down, and squashes slightly on landing before the continue prompt appears.
- **Power-up smoothing and safety:** Slow-mo eases speed in and out (`SLOWMO_EASE_RATE`); shrink eases scale smoothly and delays growing if expansion would overlap a pipe; shield break grants `SHIELD_GRACE_DURATION` (1.0 s) of blinking invulnerability.
- **Top border:** Hitting the top of the screen clamps position instead of failing the player.

## Interaction Design

- **One action per press:** `Space` and `touchstart` emit only `flap`; `Enter` emits `confirm`. Menu scenes accept both, preventing duplicate saves or double-toggling pause controls.
- **Press-triggered flaps:** Mouse flaps fire on `mousedown` (left button) and touch flaps fire on `touchstart` for minimal latency, with `FLAP_DEBOUNCE_MS` (40 ms) preventing accidental bounce.
- **Key repeat ignored:** Held `Space`, `Enter`, `Escape`, and `P` repeat events are dropped in `InputManager`.
- **Auto-pause and resume countdown:** Losing window focus (`blur`) or hiding the tab (`visibilitychange`) automatically pauses active gameplay. Resuming runs a `1.5 s` countdown (`2 … 1`) before play continues.
- **Dead-screen lockout and exit guards:** Input is locked for `DEAD_INPUT_LOCKOUT` (0.35 s) after reaching `dead`, and `finishRun` / `finishLevel` guard against duplicate end-of-run callbacks.
- **Impact feedback:** Pipe/ground deaths trigger a 90 ms hit-stop, damped screen shake, white flash, centered particle burst, and optional mobile haptic vibration (`navigator.vibrate`). Shield breaks trigger a lighter 50 ms hit-stop, subtle shake, and burst. Respects `prefers-reduced-motion` by disabling shake and softening the flash.

## Rendering Design

### Resolution model

- Internal logical resolution: `800 x 450`
- Display scaling preserves the aspect ratio
- The canvas fills the browser's visible area as much as possible without distortion
- HiDPI displays are supported through device pixel ratio scaling

### Visual style

- Hybrid rendering: hand-authored SVG art composited into Canvas with procedural lighting, glow, and particles
- Rounded, soft geometry with a chubby-bird silhouette and stronger premium-material shading
- Bright but accessible palette with deeper contrast, warmer highlights, and richer atmospheric depth
- Magical-kingdom parallax background built from layered far, mid, front, and ground art plus sparkles, wisps, and motes
- Menu and overlay scenes use a shared glass-panel UI kit so the navigation flow reads as one deliberate premium product instead of isolated scene-specific widgets
- Enchanted pipe styling uses stretched pipe-body art, ornate caps, and subtle gap emphasis without changing collision contracts
- Reward pickups and HUD indicators use the same icon set so in-game feedback and menus share one visual language
- Particle effects remain procedural for flap, reward pickup, and death polish

### Graphics system

- `src/graphics/theme.ts` centralizes visual tokens such as panel surfaces, type hierarchy, button tones, and HUD colors
- `src/graphics/ui-kit.ts` provides shared Canvas helpers for glass panels, buttons, control pills, toggles, scene titles, and the loading splash
- `src/graphics/assets.ts` preloads shipped SVG art and exposes typed lookup helpers for bird frames and reward icons
- `src/main.ts` blocks `game.start()` until the art pack is decoded so gameplay scenes never need ad hoc lazy-loading logic

## Audio Design

Audio uses the Web Audio API only.

- Sound effects are synthesized procedurally
- Background music is generated from soft pads, bass pulses, and a light arpeggio
- The goal is a loop that feels relaxing, rhythmic, and memorable without overpowering gameplay

## Architecture

### Engine

- `Game.ts` orchestrates the application
- `GameLoop.ts` drives the `requestAnimationFrame` render loop and sub-steps updates at up to 120 Hz (`SIM_MAX_STEP`)
- `Physics.ts` holds pure, DOM-free flight, rotation, collision, and reachability functions
- `Renderer.ts` manages logical and physical canvas sizing
- `InputManager.ts` normalizes keyboard and touch input

### Play Systems

- `Bird.ts`, `Pipe.ts`, `PipeManager.ts`, `Reward.ts`, `RewardManager.ts`, and `Background.ts` handle simulation and rendering
- `GameScene.ts` owns active gameplay state
- `SceneManager.ts` manages transitions between menu, gameplay, completion, and game over states

### Graphics Foundation

- `Background.ts`, `Bird.ts`, `Pipe.ts`, and `Reward.ts` render through the shared art system while preserving their gameplay APIs and hitbox semantics
- `HUD.ts` is the canonical in-run HUD renderer
- Menu, pause, game-over, and level-complete scenes share common UI chrome instead of maintaining separate panel/button implementations

### Persistence

- `ScoreManager.ts` stores scores in `localStorage`
- `AudioManager.ts` stores player sound preferences and the selected bird skin in `localStorage`

## Performance Strategy

- `requestAnimationFrame` loop
- Delta-time based updates
- Object pooling for particles and pipes
- Compact SVG art is preloaded once during boot, then reused from memory throughout the session
- Shared UI helpers reduce repeated scene-local drawing logic and keep visual changes centralized

## Deployment

- Static build output from Vite
- Relative asset paths for local hosting and GitHub Pages
- GitHub Actions workflow provided for Pages deployment
