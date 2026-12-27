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

    ctx.fillStyle = 'rgba(20, 13, 14, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, this.height * 0.78, this.width * 0.42, this.height * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor =
      this.skin === 'bee'
        ? 'rgba(255, 204, 102, 0.34)'
        : 'rgba(255, 154, 72, 0.36)';
    ctx.shadowBlur = 16;
    ctx.drawImage(asset, -drawWidth / 2, -drawHeight / 2 - 2, drawWidth, drawHeight);
    ctx.restore();

    const shine = ctx.createRadialGradient(-4, -10, 0, -4, -10, this.width * 0.75);
    shine.addColorStop(0, 'rgba(255,255,255,0.16)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.ellipse(-2, -8, this.width * 0.5, this.height * 0.35, -0.22, 0, Math.PI * 2);
    ctx.fill();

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
    const clampedScale = Math.max(0.45, scaleFactor);
    const scaledWidth = this.width * clampedScale;
    const scaledHeight = this.height * clampedScale;
    const offsetX = (this.width - scaledWidth) / 2;
    const offsetY = (this.height - scaledHeight) / 2;
    const inset = BIRD_HITBOX_INSET * clampedScale;

    return {
      x: this.x + offsetX + inset,
      y: this.y + offsetY + inset,
      width: scaledWidth - inset * 2,
      height: scaledHeight - inset * 2,
    };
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
