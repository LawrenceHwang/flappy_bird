import { drawSentinel, type GateView } from '../graphics/sentinel';
import { getPipeHitboxes } from '../engine/Physics';
import { studio } from '../graphics/flight-models';
import {
  GAME_HEIGHT,
  GROUND_HEIGHT,
  PIPE_WIDTH,
  PIPE_CAP_HITBOX_OVERHANG,
} from '../utils/constants';
import type { AABB } from '../utils/types';

export class Pipe {
  public x: number;
  public gapY: number;
  public readonly gapSize: number;
  public readonly width: number = PIPE_WIDTH;
  public passedAt: number | null = null;
  public moving: boolean;
  public oscillationSpeed: number;
  public oscillationRange: number;
  public oscillationOffset: number;
  public baseGapY: number;

  constructor(
    x: number,
    gapY: number,
    gapSize: number,
    moving: boolean = false,
    oscillationSpeed: number = 0,
    oscillationRange: number = 0,
  ) {
    this.x = x;
    this.gapY = gapY;
    this.baseGapY = gapY;
    this.gapSize = gapSize;
    this.moving = moving;
    this.oscillationSpeed = oscillationSpeed;
    this.oscillationRange = oscillationRange;
    this.oscillationOffset = Math.random() * Math.PI * 2;
  }

  update(dt: number, scrollSpeed: number, time: number): void {
    this.x -= scrollSpeed * dt * 60;

    if (this.moving) {
      this.gapY =
        this.baseGapY +
        Math.sin(time * this.oscillationSpeed + this.oscillationOffset) * this.oscillationRange;
    }
  }

  render(ctx: CanvasRenderingContext2D, view: GateView): void {
    const x = this.x + this.width / 2;
    for (const side of [-1, 1] as const) {
      drawSentinel(
        ctx,
        studio().pipe,
        x,
        this.gapY + (side * this.gapSize) / 2,
        side,
        view,
        this.passedAt,
        this.moving,
      );
    }
  }
  /** All collision boxes (bodies + caps) for this pipe pair. */
  getHitboxes(): AABB[] {
    return getPipeHitboxes(
      this.x,
      this.width,
      this.gapY,
      this.gapSize,
      GAME_HEIGHT - GROUND_HEIGHT,
    );
  }

  getTopHitbox(): AABB {
    const topHeight = this.gapY - this.gapSize / 2;
    return { x: this.x, y: 0, width: this.width, height: topHeight };
  }

  getBottomHitbox(): AABB {
    const bottomY = this.gapY + this.gapSize / 2;
    return {
      x: this.x,
      y: bottomY,
      width: this.width,
      height: GAME_HEIGHT - GROUND_HEIGHT - bottomY,
    };
  }

  isOffScreen(): boolean {
    return this.x + this.width + PIPE_CAP_HITBOX_OVERHANG < 0;
  }

  reinit(
    x: number,
    gapY: number,
    gapSize: number,
    moving: boolean,
    oscillationSpeed: number,
    oscillationRange: number,
  ): void {
    this.x = x;
    this.gapY = gapY;
    this.baseGapY = gapY;
    this.passedAt = null;
    this.moving = moving;
    this.oscillationSpeed = oscillationSpeed;
    this.oscillationRange = oscillationRange;
    this.oscillationOffset = Math.random() * Math.PI * 2;
    (this as { gapSize: number }).gapSize = gapSize;
  }
}
