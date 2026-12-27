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
