import { getPipeHitboxes } from '../engine/Physics';
import { studio } from '../graphics/flight-models';
import { GAME_HEIGHT, GROUND_HEIGHT, PIPE_WIDTH } from '../utils/constants';
import type { AABB } from '../utils/types';

export class Pipe {
  public x: number;
  public gapY: number;
  public readonly gapSize: number;
  public readonly width: number = PIPE_WIDTH;
  public passed: boolean = false;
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

  render(ctx: CanvasRenderingContext2D): void {
    const topHeight = this.gapY - this.gapSize / 2;
    const bottomY = this.gapY + this.gapSize / 2;
    const tile = studio().pipe;
    ctx.drawImage(tile, this.x - 10, topHeight - 400, 80, 400);
    ctx.save();
    ctx.translate(this.x - 10, bottomY);
    ctx.scale(1, -1);
    const length = GAME_HEIGHT - GROUND_HEIGHT - bottomY;
    if (length > 0)
      ctx.drawImage(tile, 0, 800 - length * 2, 160, length * 2, 0, -length, 80, length);
    ctx.restore();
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
    return this.x + this.width < 0;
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
    this.passed = false;
    this.moving = moving;
    this.oscillationSpeed = oscillationSpeed;
    this.oscillationRange = oscillationRange;
    this.oscillationOffset = Math.random() * Math.PI * 2;
    (this as { gapSize: number }).gapSize = gapSize;
  }
}
