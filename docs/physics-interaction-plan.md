# Physics & Interaction Elevation — Implementation Plan

## Goal

Make the flight feel **consistent, fair, and responsive** while keeping the "forgiving" design (Decision 6 in `docs/decisions.md`).

The review turned up four kinds of problems. Each one maps to a phase below:

| # | Problem (verified in code) | Where | Phase |
|---|---|---|---|
| 1 | The loop runs one **variable `dt` step per frame**. Jump height and arc change with refresh rate (30/60/144 Hz), and the game slows down below 20 fps. The docstring wrongly says "fixed-timestep". | `GameLoop.ts` | 2 |
| 2 | Rotation smoothing (`rotation += diff * 0.08 * dt * 60`) also depends on frame rate. | `Bird.ts` | 3 |
| 3 | `Physics.ts` is **dead code** that nothing imports. Bird physics is copied inline. | `Physics.ts`, `Bird.ts` | 1 |
| 4 | **Pipe hitbox ≠ pipe art.** The visible cap overhangs the hitbox by about 10px with no collision, and the hitbox reaches about 4px into the *visible* gap at both the top and bottom cap. | `Pipe.ts` | 4 |
| 5 | The bird uses a **rectangular** hitbox, so near misses at its corners count as hits. | `Bird.ts`, `GameScene.ts` | 1, 3, 5 |
| 6 | **Shield bug:** the shield is removed on contact, but the bird is still inside the pipe, so it **dies on the next frame**. | `GameScene.ts` | 5 |
| 7 | **Shrink bug:** when shrink expires inside a narrow gap, the hitbox doubles instantly and kills the bird. | `GameScene.ts` | 5 |
| 8 | Slow-mo turns on and off as an instant speed jump. | `GameScene.ts` | 5 |
| 9 | On death the bird **freezes in mid-air**, because `Bird.update` returns early when `!isAlive`. | `Bird.ts` | 3 |
| 10 | Shield glow and all particle bursts are drawn at `bird.x, bird.y`, which is the **top-left corner**, not the center. | `GameScene.ts` | 5 |
| 11 | **Space sends both `flap` and `confirm`.** In the `dead` state `onGameOver` runs twice, so the score is **saved twice**. In the pause menu, Space on the sound control flips it twice (no change). Quit also runs twice. | `InputManager.ts`, `GameScene.ts` | 5, 6 |
| 12 | Mouse flaps use `click`, which fires on **release** (about 80–150 ms late). | `GameScene.ts` | 5 |
| 13 | Holding Space auto-repeats flaps (`e.repeat` is not filtered). | `InputManager.ts` | 6 |
| 14 | No auto-pause when the tab or window loses focus. Resuming drops the player straight back into play. | `GameScene.ts` | 5 |
| 15 | Mashing taps at death can skip the death screen instantly. | `GameScene.ts` | 5 |
| 16 | Pipe gaps are fully random. With oscillation, consecutive gaps can be **physically unreachable** on Hard, Impossible, and late story levels. Climbing tops out at about 3.2 px/frame. | `PipeManager.ts` | 4 |
| 17 | No impact feedback at all: no hit-stop, shake, flash, squash/stretch, or haptics. | `Bird.ts`, `GameScene.ts` | 3, 5 |

---

## User Review Required

> [!IMPORTANT]
> **Feel changes alter balance.** All the numbers are listed in Phase 1, and each feature has a constant so it can be tuned or switched off. Scores from before this change won't be strictly comparable with scores after it. The defaults are:
> - **Apex hang + faster fall:** gravity is ×0.6 near the top of the arc and ×1.15 while falling. Jump height stays about the same (≈35px, was ≈34px).
> - **Nose stays up after a flap**, then dives (classic Flappy rotation).
> - **Score counts when the bird's center passes the pipe's center** (classic), instead of after the pipe is fully cleared.
> - **Auto-flap on "GO"** at the end of the opening countdown, so the bird launches instead of dropping (`AUTO_FLAP_ON_START`).
> - **1.5 s resume countdown** after unpausing.

> [!WARNING]
> **New dev dependency:** `vitest@^5.1.2`. I checked: it supports `vite ^8`. It adds an `npm test` script for the pure physics functions. Nothing ships to the runtime bundle.

## Open Questions

> [!IMPORTANT]
> 1. Are you OK adding **Vitest**? If not, Phase 1's tests get dropped and checking relies on `npm run build` plus manual QA.
> 2. Should **haptics** (`navigator.vibrate` on death and shield break, mobile only) stay in? The default is **yes**, behind feature detection.
> 3. Which of the defaults above would you rather **switch off**? Each is a single constant.

---

## Instructions for the Implementing Model (read first)

1. Work on a new branch: `git checkout -b feat/physics-interaction-polish`.
2. Do the phases **in order**. After **every** phase run `npm run build`. From Phase 1 on, also run `npm test`. Don't start the next phase while either one fails.
3. `tsconfig` has `noUnusedLocals` / `noUnusedParameters`. **Remove imports you stop using**, or the build fails. Watch especially `aabbOverlap` in `GameScene.ts`.
4. Files use **CRLF** line endings. Keep them.
5. **Don't change** `DifficultyConfig.ts` numbers, the art SVGs, the HUD, or the menu scenes unless a step says so.
6. All velocities are in **px per 1/60 s "frame unit"**. All `dt` values are in **seconds**. Code converts with `t = dt * 60`.
7. Commit after each phase: `git commit -am "phase N: <title>"` (use `git add` for new files).

```mermaid
flowchart LR
  P0["0 Branch + baseline"] --> P1["1 Constants + pure Physics + tests"]
  P1 --> P2["2 GameLoop sub-stepping"]
  P2 --> P3["3 Bird rewrite"]
  P3 --> P4["4 Pipe hitboxes + fair gaps"]
  P4 --> P5["5 GameScene wiring + juice + input fixes"]
  P5 --> P6["6 InputManager fixes"]
  P6 --> P7["7 Docs"]
```

### Target gameplay state machine (after Phase 5)

```mermaid
stateDiagram-v2
  [*] --> ready
  ready --> countdown: tap / Space / Enter
  countdown --> playing: timer ends (auto-flap on first start)
  playing --> paused: Esc / P / tab hidden / window blur
  paused --> countdown: Resume (1.5 s)
  paused --> GameOverScene: Quit
  playing --> dying: pipe or ground hit (90 ms hit-stop + shake + flash)
  dying --> dead: bird grounded and at least 0.9 s, or 2.2 s max
  dead --> GameOverScene: tap after 0.35 s lockout
  playing --> LevelComplete: story timer reaches 0
```

---

## Phase 0 — Branch and baseline

```powershell
git checkout -b feat/physics-interaction-polish
npm install
npm run build
```
The build must pass before you change anything. Copy this plan to `docs/physics-interaction-plan.md` and commit it.

---

## Phase 1 — Constants, pure physics module, unit tests

### [MODIFY] [constants.ts](file:///C:/Users/user/workspace/flappy_bird/src/utils/constants.ts)

Keep every existing constant. Append this block at the end:

```ts
/* ── Flight feel (velocities in px per 1/60 s) ─────────────────── */
/** |velocity| below this counts as "apex" and gets reduced gravity. */
export const APEX_VELOCITY_THRESHOLD = 0.9;
export const APEX_GRAVITY_SCALE = 0.6;
export const FALL_GRAVITY_SCALE = 1.15;
/** Nose stays pitched up until the bird falls faster than this. */
export const ROTATION_DIVE_VELOCITY = 2.4;
/** Exponential approach rates (1/s) for rotation. */
export const ROTATION_RISE_RATE = 18;
export const ROTATION_DIVE_RATE = 7;
export const FLAP_SQUASH_DURATION = 0.16;

/* ── Collision shapes ──────────────────────────────────────────── */
/** Bird collider is an ellipse matched to the body art (~85% of visible body). */
export const BIRD_COLLIDER_RX = 14;
export const BIRD_COLLIDER_RY = 10.5;
export const BIRD_COLLIDER_OFFSET_X = -2;
export const BIRD_COLLIDER_OFFSET_Y = -2;
/** Cap hitbox; visible cap art overhangs ~10px, we use 8 to stay forgiving. */
export const PIPE_CAP_HITBOX_OVERHANG = 8;
export const PIPE_CAP_HITBOX_HEIGHT = 24;

/* ── Simulation ────────────────────────────────────────────────── */
export const SIM_MAX_STEP = 1 / 120;
export const SIM_MAX_FRAME_DT = 0.1;

/* ── Death & impact feedback ───────────────────────────────────── */
export const DEATH_POP_VELOCITY = -3.2;
export const DEATH_GRAVITY_SCALE = 1.3;
export const DEATH_MIN_DURATION = 0.9;
export const DEATH_MAX_DURATION = 2.2;
export const HIT_STOP_DURATION = 0.09;
export const SHIELD_HIT_STOP_DURATION = 0.05;
export const SHAKE_DEATH_INTENSITY = 7;
export const SHAKE_SHIELD_INTENSITY = 3;
export const SHAKE_DURATION = 0.35;
export const FLASH_DECAY_RATE = 3.5;

/* ── Power-up feel ─────────────────────────────────────────────── */
export const SHIELD_GRACE_DURATION = 1.0;
export const SLOWMO_EASE_RATE = 4;
export const SHRINK_EASE_RATE = 10;

/* ── Interaction ───────────────────────────────────────────────── */
export const RESUME_COUNTDOWN_DURATION = 1.5;
export const DEAD_INPUT_LOCKOUT = 0.35;
export const IDLE_HOVER_AMPLITUDE = 6;
export const IDLE_HOVER_SPEED = 3.2;
export const AUTO_FLAP_ON_START = true;
export const FLAP_DEBOUNCE_MS = 40;

/* ── Pipe fairness (reachability) ──────────────────────────────── */
/** Conservative sustained climb (~80% of max tap-spam climb ≈ 3.2 px/frame). */
export const MAX_CLIMB_RATE = 2.6;
export const MAX_DROP_RATE = 4.5;
```

### [MODIFY] [Physics.ts](file:///C:/Users/user/workspace/flappy_bird/src/engine/Physics.ts) — replace the whole file

> [!NOTE]
> This module must stay **DOM-free**: no imports from `graphics/`, `audio/`, or entities. That keeps it testable in Node.

```ts
import {
  APEX_GRAVITY_SCALE,
  APEX_VELOCITY_THRESHOLD,
  BIRD_HEIGHT,
  FALL_GRAVITY_SCALE,
  FLAP_VELOCITY,
  GRAVITY,
  MAX_BIRD_DOWN_ROTATION,
  MAX_BIRD_UP_ROTATION,
  MAX_CLIMB_RATE,
  MAX_DROP_RATE,
  PIPE_CAP_HITBOX_HEIGHT,
  PIPE_CAP_HITBOX_OVERHANG,
  ROTATION_DIVE_VELOCITY,
  SIM_MAX_STEP,
  TERMINAL_VELOCITY,
} from '../utils/constants';
import { clamp, lerp } from '../utils/math';
import type { AABB } from '../utils/types';

/** Result of splitting a frame into equal simulation sub-steps. */
export interface FrameSplit {
  steps: number;
  step: number;
}

/**
 * Split a frame delta into N equal sub-steps no larger than `maxStep`.
 * Keeps trajectories effectively identical at 30, 60, or 144 Hz.
 */
export function splitFrame(dt: number, maxStep: number = SIM_MAX_STEP): FrameSplit {
  if (!(dt > 0)) return { steps: 0, step: 0 };
  const steps = Math.max(1, Math.ceil(dt / maxStep - 1e-9));
  return { steps, step: dt / steps };
}

/** Gravity for the current velocity: lighter at the apex, heavier when falling. */
export function gravityForVelocity(velocity: number, gravityMultiplier: number = 1): number {
  let scale = 1;
  if (Math.abs(velocity) < APEX_VELOCITY_THRESHOLD) scale = APEX_GRAVITY_SCALE;
  else if (velocity > 0) scale = FALL_GRAVITY_SCALE;
  return GRAVITY * scale * gravityMultiplier;
}

/** Anything with a vertical position and velocity. */
export interface VerticalBody {
  y: number;
  velocity: number;
}

/**
 * Constant-acceleration integration over `dt` seconds (mutates `body`).
 * Velocity is clamped to [minVelocity, maxVelocity].
 */
export function integrateVertical(
  body: VerticalBody,
  dt: number,
  gravity: number,
  minVelocity: number = FLAP_VELOCITY,
  maxVelocity: number = TERMINAL_VELOCITY,
): void {
  const t = dt * 60;
  body.y += body.velocity * t + 0.5 * gravity * t * t;
  body.velocity = clamp(body.velocity + gravity * t, minVelocity, maxVelocity);
}

/** Target pitch: hold nose-up until diving, then tilt toward max down. */
export function targetBirdRotation(velocity: number): number {
  if (velocity < ROTATION_DIVE_VELOCITY) return MAX_BIRD_UP_ROTATION;
  const t = clamp(
    (velocity - ROTATION_DIVE_VELOCITY) / (TERMINAL_VELOCITY - ROTATION_DIVE_VELOCITY),
    0,
    1,
  );
  return lerp(MAX_BIRD_UP_ROTATION, MAX_BIRD_DOWN_ROTATION, t);
}

/** Frame-rate independent exponential approach toward `target`. */
export function approachExp(current: number, target: number, ratePerSecond: number, dt: number): number {
  return target + (current - target) * Math.exp(-ratePerSecond * dt);
}

/** Exact ellipse-vs-AABB overlap (axis scaling maps the ellipse to a unit circle). */
export function ellipseIntersectsAABB(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  box: AABB,
): boolean {
  if (box.width <= 0 || box.height <= 0 || rx <= 0 || ry <= 0) return false;
  const nearestX = clamp(cx, box.x, box.x + box.width);
  const nearestY = clamp(cy, box.y, box.y + box.height);
  const dx = (cx - nearestX) / rx;
  const dy = (cy - nearestY) / ry;
  return dx * dx + dy * dy < 1;
}

/** Collision boxes for one pipe pair: [top body, top cap, bottom body, bottom cap]. */
export function getPipeHitboxes(
  x: number,
  width: number,
  gapY: number,
  gapSize: number,
  groundY: number,
): AABB[] {
  const boxes: AABB[] = [];
  const topEdge = gapY - gapSize / 2;
  const bottomEdge = gapY + gapSize / 2;
  const capX = x - PIPE_CAP_HITBOX_OVERHANG;
  const capW = width + PIPE_CAP_HITBOX_OVERHANG * 2;

  if (topEdge > 0) {
    const capH = Math.min(PIPE_CAP_HITBOX_HEIGHT, topEdge);
    boxes.push({ x, y: 0, width, height: topEdge });
    boxes.push({ x: capX, y: topEdge - capH, width: capW, height: capH });
  }

  const bottomH = groundY - bottomEdge;
  if (bottomH > 0) {
    const capH = Math.min(PIPE_CAP_HITBOX_HEIGHT, bottomH);
    boxes.push({ x, y: bottomEdge, width, height: bottomH });
    boxes.push({ x: capX, y: bottomEdge, width: capW, height: capH });
  }
  return boxes;
}

/**
 * Allowed range for the next gap center so it is always physically reachable
 * from the previous one. `slack` = how far the bird can pre-position inside a gap.
 */
export function getReachableGapRange(
  previousGapY: number,
  framesBetween: number,
  gapSize: number,
  oscillationRange: number,
  minGapY: number,
  maxGapY: number,
): { min: number; max: number } {
  const slack = Math.max(0, (gapSize - BIRD_HEIGHT) / 2);
  const maxRise = Math.max(40, framesBetween * MAX_CLIMB_RATE + slack - oscillationRange);
  const maxDrop = Math.max(40, framesBetween * MAX_DROP_RATE + slack - oscillationRange);
  const lo = Math.max(minGapY, previousGapY - maxRise);
  const hi = Math.min(maxGapY, previousGapY + maxDrop);
  if (lo > hi) {
    const fallback = clamp(previousGapY, minGapY, maxGapY);
    return { min: fallback, max: fallback };
  }
  return { min: lo, max: hi };
}
```

### [MODIFY] [package.json](file:///C:/Users/user/workspace/flappy_bird/package.json)

```powershell
npm install -D vitest@^5.1.2
```
Then add the script `"test": "vitest run"` to `"scripts"`.

### [NEW] `tests/physics.test.ts`

Put this in `tests/`, outside `src/`, so `tsc` in `npm run build` doesn't type-check it.

```ts
import { describe, expect, it } from 'vitest';
import {
  approachExp,
  ellipseIntersectsAABB,
  getPipeHitboxes,
  getReachableGapRange,
  gravityForVelocity,
  integrateVertical,
  splitFrame,
  targetBirdRotation,
} from '../src/engine/Physics';
import {
  APEX_GRAVITY_SCALE,
  FALL_GRAVITY_SCALE,
  FLAP_VELOCITY,
  GRAVITY,
  MAX_BIRD_DOWN_ROTATION,
  MAX_BIRD_UP_ROTATION,
  PIPE_CAP_HITBOX_OVERHANG,
  TERMINAL_VELOCITY,
} from '../src/utils/constants';

function simulateApex(fps: number): number {
  const body = { y: 200, velocity: FLAP_VELOCITY };
  let minY = body.y;
  const frameDt = 1 / fps;
  for (let t = 0; t < 1.5; t += frameDt) {
    const { steps, step } = splitFrame(frameDt);
    for (let i = 0; i < steps; i++) {
      integrateVertical(body, step, gravityForVelocity(body.velocity));
      minY = Math.min(minY, body.y);
    }
  }
  return minY;
}

describe('splitFrame', () => {
  it('splits into equal steps no larger than max', () => {
    const { steps, step } = splitFrame(1 / 30, 1 / 120);
    expect(steps).toBe(4);
    expect(step * steps).toBeCloseTo(1 / 30, 10);
  });
  it('returns zero steps for non-positive dt', () => {
    expect(splitFrame(0).steps).toBe(0);
    expect(splitFrame(-0.01).steps).toBe(0);
  });
});

describe('flight', () => {
  it('flap apex is frame-rate independent', () => {
    const a30 = simulateApex(30);
    const a60 = simulateApex(60);
    const a144 = simulateApex(144);
    expect(Math.abs(a30 - a60)).toBeLessThan(0.75);
    expect(Math.abs(a144 - a60)).toBeLessThan(0.75);
    expect(200 - a60).toBeGreaterThan(30);
    expect(200 - a60).toBeLessThan(40);
  });
  it('uses apex / rise / fall gravity bands', () => {
    expect(gravityForVelocity(0)).toBeCloseTo(GRAVITY * APEX_GRAVITY_SCALE);
    expect(gravityForVelocity(-3)).toBeCloseTo(GRAVITY);
    expect(gravityForVelocity(3)).toBeCloseTo(GRAVITY * FALL_GRAVITY_SCALE);
    expect(gravityForVelocity(-3, 2)).toBeCloseTo(GRAVITY * 2);
  });
  it('clamps at terminal velocity', () => {
    const body = { y: 0, velocity: 0 };
    for (let i = 0; i < 600; i++) integrateVertical(body, 1 / 120, gravityForVelocity(body.velocity));
    expect(body.velocity).toBe(TERMINAL_VELOCITY);
  });
  it('holds nose up until diving', () => {
    expect(targetBirdRotation(-3)).toBe(MAX_BIRD_UP_ROTATION);
    expect(targetBirdRotation(0)).toBe(MAX_BIRD_UP_ROTATION);
    expect(targetBirdRotation(TERMINAL_VELOCITY)).toBeCloseTo(MAX_BIRD_DOWN_ROTATION);
  });
  it('approachExp is frame-rate independent', () => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < 60; i++) a = approachExp(a, 1, 5, 1 / 60);
    for (let i = 0; i < 144; i++) b = approachExp(b, 1, 5, 1 / 144);
    expect(a).toBeCloseTo(b, 9);
  });
});

describe('collision', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  it('detects side overlap', () => {
    expect(ellipseIntersectsAABB(20, 5, 14, 10.5, box)).toBe(true);
  });
  it('forgives corner near-misses that an AABB would count', () => {
    expect(ellipseIntersectsAABB(21, 18, 14, 10.5, box)).toBe(false);
  });
  it('builds body + cap boxes aligned to the gap', () => {
    const boxes = getPipeHitboxes(100, 60, 200, 150, 400);
    expect(boxes).toHaveLength(4);
    const [topBody, topCap, bottomBody, bottomCap] = boxes;
    expect(topBody.height).toBe(125);
    expect(topCap).toEqual({ x: 100 - PIPE_CAP_HITBOX_OVERHANG, y: 101, width: 60 + PIPE_CAP_HITBOX_OVERHANG * 2, height: 24 });
    expect(bottomBody).toEqual({ x: 100, y: 275, width: 60, height: 125 });
    expect(bottomCap.y).toBe(275);
  });
  it('skips the top section when the gap reaches the ceiling', () => {
    expect(getPipeHitboxes(0, 60, 50, 120, 400)).toHaveLength(2);
  });
});

describe('gap fairness', () => {
  it('limits climbs to a reachable distance', () => {
    const r = getReachableGapRange(300, 40, 110, 0, 105, 295);
    expect(r.min).toBeCloseTo(300 - (40 * 2.6 + 40), 5);
    expect(r.max).toBe(295);
  });
  it('falls back to a valid single value when ranges do not intersect', () => {
    const r = getReachableGapRange(500, 1, 110, 0, 105, 295);
    expect(r.min).toBe(295);
    expect(r.max).toBe(295);
  });
});
```

**Exit check:** `npm test` (all green) and `npm run build` (green; nothing uses the new module yet).

---

## Phase 2 — Sub-stepped simulation loop

### [MODIFY] [GameLoop.ts](file:///C:/Users/user/workspace/flappy_bird/src/engine/GameLoop.ts)

```diff
+import { SIM_MAX_FRAME_DT } from '../utils/constants';
+import { splitFrame } from './Physics';
+
-/** Maximum delta time (seconds) to prevent the "spiral of death". */
-const MAX_DT = 1 / 20; // 0.05 s
...
 /**
- * Fixed-timestep game loop driven by `requestAnimationFrame`.
- *
- * Caps delta time at {@link MAX_DT} and pauses dt accumulation
+ * Sub-stepped game loop driven by `requestAnimationFrame`.
+ *
+ * Each frame's dt (capped at SIM_MAX_FRAME_DT) is split into equal
+ * sub-steps of at most SIM_MAX_STEP so physics is frame-rate independent.
+ * dt accumulation is paused
  * while the browser tab is hidden ...
 ...
-    // Cap dt to prevent spiral-of-death after long frames
-    const dt = Math.min(rawDt, MAX_DT);
-
-    this.updateFn(dt);
+    const dt = Math.min(rawDt, SIM_MAX_FRAME_DT);
+    const { steps, step } = splitFrame(dt);
+    for (let i = 0; i < steps; i++) {
+      this.updateFn(step);
+    }
     this.renderFn();
```

> [!NOTE]
> Every scene uses `dt * 60` scaling or `elapsed`. Smaller steps don't change their behavior. The `elapsed % 0.4 < dt` particle triggers in `GameOverScene` and `LevelCompleteScene` still fire once per period. No other file needs changes.

**Exit check:** build passes. `npm run dev`: menus, game, and transitions behave the same as before.

---

## Phase 3 — Bird rewrite (flight feel, hover, death fall, squash, ellipse collider)

### [MODIFY] [Bird.ts](file:///C:/Users/user/workspace/flappy_bird/src/entities/Bird.ts) — replace the whole file

```ts
import { artAssets } from '../graphics/assets';
import {
  approachExp,
  gravityForVelocity,
  integrateVertical,
  targetBirdRotation,
} from '../engine/Physics';
import {
  BIRD_COLLIDER_OFFSET_X,
  BIRD_COLLIDER_OFFSET_Y,
  BIRD_COLLIDER_RX,
  BIRD_COLLIDER_RY,
  BIRD_HEIGHT,
  BIRD_HITBOX_INSET,
  BIRD_WIDTH,
  BIRD_X,
  DEATH_GRAVITY_SCALE,
  DEATH_POP_VELOCITY,
  FLAP_SQUASH_DURATION,
  FLAP_VELOCITY,
  GAME_HEIGHT,
  GRAVITY,
  GROUND_HEIGHT,
  IDLE_HOVER_AMPLITUDE,
  IDLE_HOVER_SPEED,
  MAX_BIRD_DOWN_ROTATION,
  MAX_BIRD_UP_ROTATION,
  ROTATION_DIVE_RATE,
  ROTATION_RISE_RATE,
  TERMINAL_VELOCITY,
  WING_FLAP_SPEED,
} from '../utils/constants';
import { clamp } from '../utils/math';
import type { AABB, BirdSkin } from '../utils/types';

/** Ellipse collider in world space. */
export interface BirdCollider {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export type DeathCause = 'pipe' | 'ground';

export class Bird {
  public x: number = BIRD_X;
  public y: number = (GAME_HEIGHT - GROUND_HEIGHT) / 2;
  public velocity: number = 0;
  public rotation: number = 0;
  public readonly width: number = BIRD_WIDTH;
  public readonly height: number = BIRD_HEIGHT;
  public isAlive: boolean = true;
  /** True once a dead bird has come to rest on the ground. */
  public isGrounded: boolean = false;
  public wingAngle: number = 0;
  public skin: BirdSkin;
  /** Render-only alpha multiplier (used for invulnerability blinking). */
  public opacity: number = 1;

  private wingTime = 0;
  private squashTimer = 0;
  private squashKind: 'stretch' | 'flat' = 'stretch';
  private hoverTime = 0;
  private hoverBaseY = this.y;

  constructor(skin: BirdSkin = 'default') {
    this.skin = skin;
  }

  get centerX(): number {
    return this.x + this.width / 2;
  }

  get centerY(): number {
    return this.y + this.height / 2;
  }

  /** Set the resting height used by {@link idle}. */
  setHoverBase(y: number): void {
    this.hoverBaseY = y;
    this.y = y;
    this.hoverTime = 0;
  }

  /** Gentle hover used during ready / opening countdown. */
  idle(dt: number): void {
    this.hoverTime += dt;
    this.y = this.hoverBaseY + Math.sin(this.hoverTime * IDLE_HOVER_SPEED) * IDLE_HOVER_AMPLITUDE;
    this.velocity = 0;
    this.rotation = approachExp(this.rotation, 0, ROTATION_DIVE_RATE, dt);
    this.advanceWings(dt, 0.8);
    this.tickSquash(dt);
  }

  update(dt: number, gravityMultiplier: number): void {
    this.tickSquash(dt);

    if (!this.isAlive) {
      this.updateDead(dt, gravityMultiplier);
      return;
    }

    integrateVertical(this, dt, gravityForVelocity(this.velocity, gravityMultiplier));
    this.advanceWings(dt, 1);

    const target = targetBirdRotation(this.velocity);
    const rate = target < this.rotation ? ROTATION_RISE_RATE : ROTATION_DIVE_RATE;
    this.rotation = clamp(
      approachExp(this.rotation, target, rate, dt),
      MAX_BIRD_UP_ROTATION,
      MAX_BIRD_DOWN_ROTATION,
    );

    if (this.y < 0) {
      this.y = 0;
      this.velocity = Math.max(0, this.velocity);
      this.rotation = Math.max(this.rotation, -0.15);
    }
  }

  flap(): void {
    if (!this.isAlive) return;
    this.velocity = FLAP_VELOCITY;
    this.wingTime = 0;
    this.wingAngle = -0.6;
    this.squashKind = 'stretch';
    this.squashTimer = FLAP_SQUASH_DURATION;
  }

  render(ctx: CanvasRenderingContext2D, scaleFactor: number = 1.0): void {
    const asset = artAssets.getBirdFrame(this.skin, this.wingAngle);
    const drawWidth = this.width * 1.54;
    const drawHeight = this.height * 1.54;

    const k = (this.squashTimer / FLAP_SQUASH_DURATION) ** 2;
    const sx = this.squashKind === 'stretch' ? 1 - 0.12 * k : 1 + 0.16 * k;
    const sy = this.squashKind === 'stretch' ? 1 + 0.16 * k : 1 - 0.14 * k;

    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.translate(this.centerX, this.centerY);
    ctx.rotate(this.rotation);
    ctx.scale(scaleFactor * sx, scaleFactor * sy);

    // >>> Keep the existing drawing code here unchanged: shadow ellipse,
    // >>> glow drawImage, and radial "shine". It starts at
    // >>> `ctx.fillStyle = 'rgba(20, 13, 14, 0.18)';` and ends just before
    // >>> the final `ctx.restore();` in the current file.

    ctx.restore();
  }

  /** Ellipse collider used for pipe and ground collision. */
  getCollider(scaleFactor: number = 1.0): BirdCollider {
    const s = Math.max(0.45, scaleFactor);
    return {
      cx: this.centerX + BIRD_COLLIDER_OFFSET_X * s,
      cy: this.centerY + BIRD_COLLIDER_OFFSET_Y * s,
      rx: BIRD_COLLIDER_RX * s,
      ry: BIRD_COLLIDER_RY * s,
    };
  }

  /** Generous AABB, still used for reward pickups. */
  getHitbox(scaleFactor: number = 1.0): AABB {
    // >>> Keep the current getHitbox body unchanged.
  }

  reset(): void {
    this.x = BIRD_X;
    this.y = (GAME_HEIGHT - GROUND_HEIGHT) / 2;
    this.hoverBaseY = this.y;
    this.velocity = 0;
    this.rotation = 0;
    this.isAlive = true;
    this.isGrounded = false;
    this.opacity = 1;
    this.wingAngle = 0;
    this.wingTime = 0;
    this.squashTimer = 0;
    this.hoverTime = 0;
  }

  die(cause: DeathCause = 'pipe'): void {
    if (!this.isAlive) return;
    this.isAlive = false;
    this.opacity = 1;
    this.velocity = cause === 'pipe' ? DEATH_POP_VELOCITY : 0;
  }

  // ── private ──────────────────────────────────────────────

  private updateDead(dt: number, gravityMultiplier: number): void {
    if (this.isGrounded) return;
    integrateVertical(
      this,
      dt,
      GRAVITY * DEATH_GRAVITY_SCALE * gravityMultiplier,
      -Infinity,
      TERMINAL_VELOCITY * 1.25,
    );
    this.rotation = approachExp(this.rotation, Math.PI / 2, 9, dt);
    if (this.y < 0) {
      this.y = 0;
      this.velocity = Math.max(0, this.velocity);
    }
    const restY = GAME_HEIGHT - GROUND_HEIGHT - this.height * 0.8;
    if (this.y >= restY) {
      this.y = restY;
      this.velocity = 0;
      this.isGrounded = true;
      this.squashKind = 'flat';
      this.squashTimer = FLAP_SQUASH_DURATION;
    }
  }

  private advanceWings(dt: number, speedScale: number): void {
    this.wingTime += dt * 60 * speedScale;
    this.wingAngle = Math.sin(this.wingTime * WING_FLAP_SPEED) * 0.6;
  }

  private tickSquash(dt: number): void {
    this.squashTimer = Math.max(0, this.squashTimer - dt);
  }
}
```

> [!IMPORTANT]
> The `>>>` comments mean **copy the existing code verbatim**. The current `render` uses local `cx/cy` only for `translate`. Those are replaced by `this.centerX/centerY`, so delete the old `const cx`/`const cy` lines.

**Exit check:** build passes. In-game the bird is still playable. `GameScene` still calls `getHitbox` for pipes until Phase 5, so collision feel won't change yet.

---

## Phase 4 — Pipe hitboxes aligned to art + fair gap generation

### [MODIFY] [Pipe.ts](file:///C:/Users/user/workspace/flappy_bird/src/entities/Pipe.ts)

1. Import `getPipeHitboxes` from `'../engine/Physics'`, and add a method:

```ts
  /** All collision boxes (bodies + caps) for this pipe pair. */
  getHitboxes(): AABB[] {
    return getPipeHitboxes(this.x, this.width, this.gapY, this.gapSize, GAME_HEIGHT - GROUND_HEIGHT);
  }
```
Keep `getTopHitbox` / `getBottomHitbox` as they are, for compatibility.

2. **Line the cap art up with the gap edge.** The cap SVG has about 4px of transparent padding top and bottom when drawn at 34px tall, so the visible cap edge currently sits 4px *outside* the hitbox. In `renderSection`, add `const CAP_ART_INSET = 4;` at the top of the file and replace the geometry lines:

```diff
-    const capY = position === 'top' ? y + h - capHeight : y;
-    const bodyY = position === 'top' ? y : y + capHeight - 6;
-    const bodyHeight = Math.max(0, h - capHeight + 6);
+    // Shift the cap toward the gap so its visible edge sits exactly on the
+    // hitbox edge, and extend the body under the cap so there is no seam.
+    const capY = position === 'top' ? y + h - capHeight + CAP_ART_INSET : y - CAP_ART_INSET;
+    const bodyY = position === 'top' ? y : y + capHeight - 16;
+    const bodyHeight = Math.max(0, position === 'top' ? h - capHeight + 12 : h - capHeight + 16);
```
Leave everything else in `renderSection` as is (shadows, glow).

### [MODIFY] [PipeManager.ts](file:///C:/Users/user/workspace/flappy_bird/src/entities/PipeManager.ts)

```diff
+import { getReachableGapRange } from '../engine/Physics';
 ...
   private initialSpawnProgress: number = 0;
+  private lastGapY: number | null = null;
+  private referenceSpeed: number = 3;
+
+  /** Base (un-slowed) scroll speed, used for gap reachability. */
+  setReferenceSpeed(speed: number): void {
+    this.referenceSpeed = Math.max(0.1, speed);
+  }
 ...
   spawnPipe(...) {
     const playableHeight = GAME_HEIGHT - GROUND_HEIGHT;
-    const minGapY = MIN_PIPE_HEIGHT + gapSize / 2;
-    const maxGapY = playableHeight - MIN_PIPE_HEIGHT - gapSize / 2;
-    const gapY = randomRange(minGapY, maxGapY);
+    // Keep oscillating pipes inside bounds for their whole motion.
+    const margin = moving ? oscillationRange : 0;
+    let minGapY = MIN_PIPE_HEIGHT + gapSize / 2 + margin;
+    let maxGapY = playableHeight - MIN_PIPE_HEIGHT - gapSize / 2 - margin;
+    if (minGapY > maxGapY) {
+      minGapY = playableHeight / 2;
+      maxGapY = playableHeight / 2;
+    }
+    const previous = this.lastGapY ?? playableHeight / 2;
+    const framesBetween = this.pipeSpacing / this.referenceSpeed;
+    const range = getReachableGapRange(previous, framesBetween, gapSize, margin, minGapY, maxGapY);
+    const gapY = randomRange(range.min, range.max);
+    this.lastGapY = gapY;
     const spawnX = GAME_WIDTH + SPAWN_MARGIN;
 ...
   reset(): void {
     ...
     this.spawnTimer = this.initialSpawnProgress;
+    this.lastGapY = null;
   }
```

**Exit check:** build + tests pass. Visually, the edge of each cap's rounded rim lines up with where the bird dies (manual check after Phase 5).

---

## Phase 5 — GameScene: collision, death flow, power-up fixes, juice, interaction

### [MODIFY] [GameScene.ts](file:///C:/Users/user/workspace/flappy_bird/src/scenes/GameScene.ts)

#### 5.1 Imports
- Remove `aabbOverlap` from `'../utils/math'`. **Delete the whole import line**, because nothing else from it is used.
- Add `import { approachExp, ellipseIntersectsAABB } from '../engine/Physics';`
- Add `import type { BirdCollider, DeathCause } from '../entities/Bird';` (merge with the existing `Bird` import).
- Import the new constants: `AUTO_FLAP_ON_START, DEAD_INPUT_LOCKOUT, DEATH_MAX_DURATION, DEATH_MIN_DURATION, FLASH_DECAY_RATE, HIT_STOP_DURATION, RESUME_COUNTDOWN_DURATION, SHAKE_DEATH_INTENSITY, SHAKE_DURATION, SHAKE_SHIELD_INTENSITY, SHIELD_GRACE_DURATION, SHIELD_HIT_STOP_DURATION, SHRINK_EASE_RATE, SLOWMO_EASE_RATE`.
- Import `type Pipe` from `'../entities/Pipe'` for the helper signature.

#### 5.2 New fields (under `// State`)
```ts
  private ended = false;          // guards onGameOver / onLevelComplete double-calls
  private hasStartedOnce = false; // first countdown vs resume countdown
  private deadTime = 0;           // time spent in 'dead' (input lockout)
  private hitStop = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private flashAlpha = 0;
  private invulnerable = 0;       // post-shield grace, seconds
  private speedMult = 1;          // eased slow-mo multiplier
  private reducedMotion = false;
  private onVisibilityChange: (() => void) | null = null;
  private onWindowBlur: (() => void) | null = null;
```
Rename the field `onMouseClick` → `onMouseDown`.

#### 5.3 `enter()` additions
Replace `this.bird.x = BIRD_X; this.bird.y = GAME_HEIGHT / 2;` with:
```ts
    this.bird.x = BIRD_X;
    this.bird.setHoverBase((GAME_HEIGHT - GROUND_HEIGHT) / 2);
```
After `setInitialSpawnProgress(...)`, add `this.pipeManager.setReferenceSpeed(this.difficulty.scrollSpeed);`.
Reset all the new fields: `ended=false, hasStartedOnce=false, deadTime=0, hitStop=0, shakeTime=0, shakeIntensity=0, flashAlpha=0, invulnerable=0, speedMult=1`, and
```ts
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
```

#### 5.4 Exit guards and replacing `onGameOver` calls
Add:
```ts
  private finishRun(): void {
    if (this.ended) return;
    this.ended = true;
    this.onGameOver(this.score);
  }

  private finishLevel(): void {
    if (this.ended || !this.levelConfig) return;
    this.ended = true;
    this.onLevelComplete?.(this.levelConfig.level, this.score);
  }
```
Replace **every** `this.onGameOver(this.score)` with `this.finishRun()`. There are 5 call sites: `handleInput` confirm/dead, `handleFlap` dead, `handlePauseInput` quit, the mouse handler quit, and the touch handler quit. Replace the story-timer `this.onLevelComplete?.(...)` with `this.finishLevel()`.

In the two `dead` branches (`handleInput` 'confirm' and `handleFlap` 'dead'), only continue after the lockout:
```ts
if (this.deadTime >= DEAD_INPUT_LOCKOUT) this.finishRun();
```

#### 5.5 Flap helper (centered particles, a puff aimed down and back)
Replace the body of `handleFlap`'s `'playing'` case with `this.flapBird();`, and add:
```ts
  private flapBird(): void {
    this.bird.flap();
    this.particles.emit(this.bird.centerX - 6, this.bird.centerY + 4, FLAP_PARTICLE_COUNT, COLORS.particles.flap, {
      direction: Math.PI * 0.75,
      speedMin: 1,
      speedMax: 2.5,
    });
    AudioManager.getInstance().playFlap();
  }
```

#### 5.6 Replace `update(dt)` completely
```ts
  update(dt: number): void {
    if (this.paused) return;
    this.tickEffects(dt);

    if (this.state === 'ready') {
      this.bird.idle(dt);
      return;
    }

    if (this.state === 'countdown') {
      if (!this.hasStartedOnce) this.bird.idle(dt);
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= 0) {
        this.countdownRemaining = 0;
        this.state = 'playing';
        if (!this.hasStartedOnce) {
          this.hasStartedOnce = true;
          if (AUTO_FLAP_ON_START) this.flapBird();
        }
      }
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    if (this.state === 'dying') {
      this.deathTimer += dt;
      this.bird.update(dt, this.difficulty.gravityMultiplier);
      this.particles.update(dt);
      const settled = this.bird.isGrounded && this.deathTimer >= DEATH_MIN_DURATION;
      if (settled || this.deathTimer >= DEATH_MAX_DURATION) {
        this.state = 'dead';
        this.deadTime = 0;
      }
      return;
    }

    if (this.state === 'dead') {
      this.deadTime += dt;
      this.particles.update(dt);
      return;
    }

    // ── playing ──
    this.gameTime += dt;

    const targetSpeedMult = this.hasReward('slowmo') ? SLOWMO_FACTOR : 1;
    this.speedMult = approachExp(this.speedMult, targetSpeedMult, SLOWMO_EASE_RATE, dt);
    const effectiveSpeed = this.difficulty.scrollSpeed * this.speedMult;

    this.bird.update(dt, this.difficulty.gravityMultiplier);

    const pipeCountBefore = this.pipeManager.getActivePipes().length;
    this.pipeManager.update(
      dt,
      effectiveSpeed,
      this.gameTime,
      this.difficulty.pipeGap,
      this.difficulty.movingPipes,
      this.difficulty.pipeOscillationSpeed,
      this.difficulty.pipeOscillationRange,
    );

    const pipes = this.pipeManager.getActivePipes();
    if (this.rewardManager && pipes.length > pipeCountBefore) {
      const newest = pipes[pipes.length - 1];
      this.rewardManager.trySpawn(newest.x, newest.gapY, newest.gapSize);
    }

    this.background.update(dt, effectiveSpeed);
    this.particles.update(dt);

    this.updateScale(dt, pipes);
    this.updateInvulnerability(dt);

    const collider = this.bird.getCollider(this.scaleFactor);
    if (this.invulnerable <= 0 && this.collidesWithPipe(collider, pipes)) {
      if (this.hasReward('shield')) {
        this.breakShield();
      } else {
        this.die('pipe');
        return;
      }
    }

    // Score when the bird's center passes the pipe's center (classic timing).
    let passedCount = 0;
    for (const pipe of pipes) {
      if (!pipe.passed && pipe.x + pipe.width / 2 < this.bird.centerX) {
        pipe.passed = true;
        passedCount++;
      }
    }
    if (passedCount > 0) {
      this.score += passedCount * this.scoreMultiplier;
      AudioManager.getInstance().playScore();
    }

    // Bottom edge fails; the top edge is intentionally safe.
    if (collider.cy + collider.ry >= GAME_HEIGHT - GROUND_HEIGHT) {
      this.die('ground');
      return;
    }

    if (this.mode === 'story' && this.levelConfig) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.finishLevel();
        return;
      }
    }

    if (this.rewardManager) {
      this.rewardManager.update(dt, effectiveSpeed);
      const collected = this.rewardManager.checkCollision(this.bird.getHitbox(this.scaleFactor));
      if (collected) {
        this.activateReward(collected);
        AudioManager.getInstance().playReward();
        this.particles.emit(this.bird.centerX, this.bird.centerY, REWARD_PARTICLE_COUNT, COLORS.particles.reward);
      }
    }

    this.tickRewardTimers(dt);
  }
```

#### 5.7 New private helpers (add to the "game logic" section)
```ts
  private collidesWithPipe(c: BirdCollider, pipes: readonly Pipe[]): boolean {
    for (const pipe of pipes) {
      for (const box of pipe.getHitboxes()) {
        if (ellipseIntersectsAABB(c.cx, c.cy, c.rx, c.ry, box)) return true;
      }
    }
    return false;
  }

  /** Ease shrink in/out; never grow while growing would overlap a pipe. */
  private updateScale(dt: number, pipes: readonly Pipe[]): void {
    const target = this.hasReward('shrink') ? SHRINK_FACTOR : 1;
    const next = approachExp(this.scaleFactor, target, SHRINK_EASE_RATE, dt);
    if (next > this.scaleFactor && this.collidesWithPipe(this.bird.getCollider(next), pipes)) return;
    this.scaleFactor = Math.abs(next - target) < 0.001 ? target : next;
  }

  private updateInvulnerability(dt: number): void {
    if (this.invulnerable <= 0) return;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.bird.opacity =
      this.invulnerable > 0 && Math.floor(this.invulnerable / 0.08) % 2 === 0 ? 0.35 : 1;
  }

  private breakShield(): void {
    this.removeReward('shield');
    this.invulnerable = SHIELD_GRACE_DURATION;
    this.hitStop = SHIELD_HIT_STOP_DURATION;
    this.addShake(SHAKE_SHIELD_INTENSITY);
    this.particles.emit(this.bird.centerX, this.bird.centerY, REWARD_PARTICLE_COUNT * 2, COLORS.particles.reward, {
      speedMin: 2,
      speedMax: 5,
    });
    AudioManager.getInstance().playReward();
    this.vibrate(20);
  }

  private addShake(intensity: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = SHAKE_DURATION;
  }

  private tickEffects(dt: number): void {
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime === 0) this.shakeIntensity = 0;
    this.flashAlpha = Math.max(0, this.flashAlpha - FLASH_DECAY_RATE * dt);
  }

  private vibrate(ms: number): void {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* unsupported */
    }
  }

  private autoPause(): void {
    if (this.state === 'playing' && !this.paused) {
      this.paused = true;
      this.pauseSelectedIndex = 0;
    }
  }
```

Replace `die()`:
```ts
  private die(cause: DeathCause): void {
    if (this.state === 'dying' || this.state === 'dead') return;
    this.state = 'dying';
    this.deathTimer = 0;
    this.bird.die(cause);
    this.hitStop = HIT_STOP_DURATION;
    this.addShake(SHAKE_DEATH_INTENSITY);
    this.flashAlpha = this.reducedMotion ? 0.25 : 0.55;
    AudioManager.getInstance().playCollision();
    this.particles.emit(this.bird.centerX, this.bird.centerY, DEATH_PARTICLE_COUNT, COLORS.particles.death);
    this.vibrate(40);
  }
```

Replace `resume()` (adds a short countdown before play continues):
```ts
  private resume(): void {
    this.paused = false;
    this.state = 'countdown';
    this.countdownRemaining = RESUME_COUNTDOWN_DURATION;
  }
```

#### 5.8 Rendering changes
Wrap the **world layers** (background → pipes → rewards → shield glow → bird → particles → ground) in shake, then draw the flash. HUD and overlays stay unshaken:
```ts
  render(ctx: CanvasRenderingContext2D): void {
    const shaking = this.shakeTime > 0 && this.shakeIntensity > 0;
    if (shaking) {
      const falloff = this.shakeTime / SHAKE_DURATION;
      const mag = this.shakeIntensity * falloff * falloff;
      ctx.save();
      ctx.fillStyle = this.skyBottom; // hide edge gaps revealed by translation
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    // ... existing world-layer calls, unchanged order ...

    if (shaking) ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // ... existing HUD / overlay / pause code, unchanged ...
  }
```
Fix `renderShieldGlow` so it centers on the bird and scales with shrink:
```diff
-    ctx.arc(this.bird.x, this.bird.y, 30, 0, Math.PI * 2);
+    ctx.arc(this.bird.centerX, this.bird.centerY, 30 * Math.max(0.6, this.scaleFactor), 0, Math.PI * 2);
```

#### 5.9 Listeners
In `registerListeners()`, **before** the `if (!this.canvas) return;` line:
```ts
    this.onVisibilityChange = () => {
      if (document.hidden) this.autoPause();
    };
    this.onWindowBlur = () => this.autoPause();
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('blur', this.onWindowBlur);
```
Turn the `click` handler into a **press** handler so flaps fire on mouse-down:
```diff
-    this.onMouseClick = (e: MouseEvent) => {
+    this.onMouseDown = (e: MouseEvent) => {
+      if (e.button !== 0) return;
       if (!this.canvas) return;
       ... body unchanged (with finishRun replacements) ...
     };
 ...
-    this.canvas.addEventListener('click', this.onMouseClick);
+    this.canvas.addEventListener('mousedown', this.onMouseDown);
```
> [!NOTE]
> Keep the existing `touchstart` handler. Its `preventDefault()` stops the browser from also firing a mouse event for the same touch, so `mousedown` won't double-fire on touch devices.

In `unregisterListeners()`, swap `click`/`onMouseClick` for `mousedown`/`onMouseDown`, and also remove the `visibilitychange` and `blur` listeners and null them out.

**Exit check:** build + tests pass. Go through the manual checklist below.

---

## Phase 6 — InputManager: one action per press

### [MODIFY] [InputManager.ts](file:///C:/Users/user/workspace/flappy_bird/src/engine/InputManager.ts)

```diff
+import { FLAP_DEBOUNCE_MS } from '../utils/constants';
 import type { InputAction } from '../utils/types';
-const FLAP_DEBOUNCE_MS = 80;
 ...
   private onKeyDown(e: KeyboardEvent): void {
     switch (e.code) {
       case 'Space':
         e.preventDefault();
+        if (e.repeat) return;
         this.emitFlap();
-        this.emit(this.confirmCallbacks);
         break;
       case 'Enter':
+        if (e.repeat) return;
         this.emit(this.confirmCallbacks);
         break;
       case 'Escape':
       case 'KeyP':
+        if (e.repeat) return;
         this.emit(this.pauseCallbacks);
         break;
     }
   }

   private onTouchStart(e: TouchEvent): void {
     if (e.defaultPrevented) return;
     e.preventDefault();
     this.emitFlap();
-    this.emit(this.confirmCallbacks);
   }
```
Update the `onConfirm` docstring to say "(Enter)".

> [!NOTE]
> This is safe because every menu scene (`MenuScene`, `DifficultySelectScene`, `GameOverScene`, `LevelCompleteScene`) already treats `'flap'` the same as `'confirm'`, so Space still activates menu buttons.

---

## Phase 7 — Documentation

- **[MODIFY] `docs/design.md`:**
  - Rewrite **Physics Design**: sub-stepped 120 Hz simulation, apex hang and fall gravity, nose-up hold rotation, ellipse bird collider, cap-inclusive pipe hitboxes aligned to the art, reachable gap generation, and the death fall.
  - Add an **Interaction Design** section: one action per key press, flaps on press (mouse-down / touch-start), key repeat ignored, auto-pause on blur, resume countdown, dead-screen lockout, hit-stop/shake/flash/haptics, and `prefers-reduced-motion`.
  - Update the Core loop bullet about the countdown (auto-flap on GO).
  - Update the Engine bullet for `GameLoop.ts`.
- **[MODIFY] `docs/decisions.md`:** add
  - **Decision 9:** sub-stepped simulation instead of render-interpolated fixed step (simpler, no interpolation state, frame-rate independent within 1px).
  - **Decision 10:** ellipse collider and art-aligned pipe hitboxes (fairness: collisions match what the player sees).
  - **Decision 11:** one input action per key press, flaps fire on press.
  - **Decision 12:** pipe gaps always reachable.
- **[MODIFY] `PROGRESS.md`:** replace the current-status section with this effort's status, what was done, and the re-test list.

---

## Verification Plan

### Automated Tests
```powershell
npm test        # vitest run: tests/physics.test.ts, all green
npm run build   # tsc strict + vite build, zero errors
```

### Manual Verification (`npm run dev`, Chrome)

| # | Action | Expected |
|---|---|---|
| 1 | Open Story L1, wait on "Ready" | Bird hovers gently with wings moving |
| 2 | Start, let the countdown end | Bird auto-flaps upward on GO |
| 3 | Flap repeatedly | Nose snaps up, hangs briefly at the apex, then dives; slight stretch on each flap |
| 4 | Hold Space | Exactly **one** flap |
| 5 | Click with the mouse | Flap fires on **press**, not release |
| 6 | Graze a pipe-cap corner diagonally | Corner near-misses survive; touching the cap rim's overhang kills |
| 7 | Die on a pipe | Brief freeze, shake, white flash, bird pops up then falls nose-down to the ground and squashes; "continue" chip appears after it lands |
| 8 | Mash Space during and right after death | Death screen isn't skipped instantly; **only one** high-score entry is saved (DevTools → Application → localStorage `flappy_bird_high_scores`) |
| 9 | Infinite Easy: pick up Shield, fly into a pipe | Shield breaks, bird blinks for about 1 s and passes through **without dying** |
| 10 | Pick up Shrink, sit inside a gap as it expires | Bird grows smoothly, and only once clear of the pipe |
| 11 | Pick up Slow-mo | Speed eases down and back up, no jolt |
| 12 | Press Esc → Resume | "2 … 1" countdown, then play continues |
| 13 | Pause with Esc, highlight Sound, press **Space** | Sound toggles **once** |
| 14 | Alt-Tab / switch browser tab mid-run | Game is paused on return |
| 15 | DevTools → Performance → CPU 6× slowdown | Jump arc and height look the same as unthrottled |
| 16 | Enable "Emulate prefers-reduced-motion: reduce" (DevTools Rendering) | No screen shake; flash is softer |
| 17 | Infinite Impossible, several runs | No consecutive gaps that need an impossible climb |
| 18 | Mobile or touch emulation: tap to flap, tap pause buttons | One flap per tap; buttons work; no double actions |
