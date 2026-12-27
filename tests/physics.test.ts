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
