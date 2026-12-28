import { expect, it } from 'vitest';
import { Bird } from '../src/entities/Bird';
import { Pipe } from '../src/entities/Pipe';
import {
  GAME_HEIGHT,
  GROUND_HEIGHT,
  PIPE_CAP_HITBOX_HEIGHT,
  PIPE_CAP_HITBOX_OVERHANG,
  PIPE_WIDTH,
} from '../src/utils/constants';

it('keeps the gate opening aligned with the moving collars and resets the pass light on reuse', () => {
  const gate = new Pipe(300, 190, 110, true, 2, 45);
  gate.oscillationOffset = 0;
  gate.update(1 / 60, 3, Math.PI / 4);
  const [, upper, lower] = gate.getHitboxes();
  expect(upper.y + PIPE_CAP_HITBOX_HEIGHT).toBe(180);
  expect(lower.y).toBe(290);
  expect(lower.y + lower.height).toBe(GAME_HEIGHT - GROUND_HEIGHT);
  expect(upper.width).toBe(PIPE_WIDTH + 2 * PIPE_CAP_HITBOX_OVERHANG);
  gate.passedAt = 1;
  gate.reinit(800, 200, 160, false, 0, 0);
  expect(gate.passedAt).toBeNull();
  expect(gate.getBottomHitbox().y).toBe(280);
});

it('keeps goggles and a center pass flourish independent of flight physics', () => {
  const pilot = new Bird();
  const reference = new Bird();
  for (let i = 0; i < 100; i++) {
    if (i % 36 === 0) {
      pilot.flap();
      reference.flap();
    }
    pilot.approachGate(1 / 60, 120 - i * 3, 3);
    if (i === 40) pilot.crossGate(true);
    pilot.update(1 / 60, 1);
    reference.update(1 / 60, 1);
    expect(pilot.getCollider()).toEqual(reference.getCollider());
  }
});
