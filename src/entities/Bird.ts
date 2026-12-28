import { studio } from '../graphics/flight-models';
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
  // Render-only damped bank & trail history. Keep the collider on the flight plane.
  private bank = 0;
  private bankSpeed = 0;
  private age = 0;
  private visor = 0;
  private gateTime = -1;
  private perfect = false;
  private trailY: number[] = [];
  private trailSampleTimer = 0;

  approachGate(dt: number, distance: number, speed: number) {
    // Close the goggles shortly before crossing even at the fastest speed.
    const seconds = distance / (60 * speed);
    const target = seconds < 0.42 && distance > -42 ? 1 : 0;
    this.visor = approachExp(this.visor, target, target ? 17 : 10, dt);
  }

  crossGate(perfect: boolean) {
    this.perfect = perfect;
    this.gateTime = this.age;
  }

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

    // Record compact render-only slipstream ribbon points at fixed cadence
    this.trailSampleTimer += dt;
    if (this.trailSampleTimer >= 1 / 45) {
      this.trailSampleTimer = 0;
      this.trailY.unshift(this.centerY);
      if (this.trailY.length > 9) this.trailY.pop();
    }
  }

  flap(): void {
    if (!this.isAlive) return;
    this.velocity = FLAP_VELOCITY;
    this.bankSpeed = -5.5;
    this.wingTime = 0;
    this.wingAngle = -0.6;
    this.squashKind = 'stretch';
    this.squashTimer = FLAP_SQUASH_DURATION;
  }

  render(ctx: CanvasRenderingContext2D, scaleFactor: number = 1.0, reducedMotion = false): void {
    const k = (this.squashTimer / FLAP_SQUASH_DURATION) ** 2;
    const sx = this.squashKind === 'stretch' ? 1 - 0.12 * k : 1 + 0.16 * k;
    const sy = this.squashKind === 'stretch' ? 1 + 0.16 * k : 1 - 0.14 * k;

    ctx.save();
    ctx.globalAlpha = this.opacity;

    // Ground contact shadow on the viaduct deck
    const ground = GAME_HEIGHT - GROUND_HEIGHT;
    const height = clamp((ground - this.centerY) / 165, 0, 1);
    if (height < 1) {
      ctx.save();
      ctx.translate(this.centerX, ground + 3);
      ctx.scale(scaleFactor * (1 + height), 0.24 * scaleFactor);
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
      shade.addColorStop(0, '#00001fcc');
      shade.addColorStop(1, '#00001f00');
      ctx.globalAlpha *= 1 - height;
      ctx.fillStyle = shade;
      ctx.fillRect(-22, -22, 44, 44);
      ctx.restore();
    }

    const progress = (this.age - this.gateTime) / 0.56;
    const flare = this.isAlive && !reducedMotion && progress < 1 ? Math.sin(Math.PI * progress) : 0;

    // Subtle aerodynamic slipstream ribbon behind the pilot in flight
    if (this.isAlive && !reducedMotion && this.trailY.length >= 3) {
      ctx.save();
      const ribbonColor =
        flare > 0 && this.perfect
          ? 'rgba(255, 222, 128,'
          : this.skin === 'bee'
            ? 'rgba(110, 245, 236,'
            : 'rgba(255, 236, 206,';
      ctx.lineCap = 'round';
      for (let i = 0; i < this.trailY.length - 1; i++) {
        const a = (1 - i / (this.trailY.length - 1)) * (flare > 0 && this.perfect ? 0.44 : 0.2);
        ctx.strokeStyle = `${ribbonColor} ${a.toFixed(3)})`;
        ctx.lineWidth = (1 - i / this.trailY.length) * (flare > 0 && this.perfect ? 3.2 : 1.8) * scaleFactor;
        ctx.beginPath();
        ctx.moveTo(this.centerX - 18 - i * 8, this.trailY[i] + 3);
        ctx.lineTo(this.centerX - 18 - (i + 1) * 8, this.trailY[i + 1] + 3);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.translate(this.centerX, this.centerY);

    // Gate-pass slipstream rings & precision gold/cyan streaks
    if (flare > 0) {
      ctx.save();
      ctx.scale(scaleFactor, scaleFactor);
      ctx.globalCompositeOperation = 'lighter';
      const accent = this.perfect ? '#ffe28a' : '#77fff4';
      ctx.strokeStyle = accent;
      for (let i = 0; i < 2; i++) {
        const size = 14 + progress * (i ? 32 : 23);
        ctx.beginPath();
        ctx.ellipse(
          -10 - progress * (i ? 66 : 44),
          0,
          size * 0.3,
          size,
          -this.rotation * 0.3,
          0,
          2 * Math.PI,
        );
        ctx.globalAlpha = flare * (1 - progress) * 0.62;
        ctx.lineWidth = (1 - progress) * 2.1;
        ctx.stroke();
      }
      for (let i = 0; i < (this.perfect ? 14 : 7); i++) {
        const u = ((i * 13) % 17) / 17;
        const x = -(12 + progress * (35 + u * 82));
        const y = (i % 2 ? 1 : -1) * Math.sin(i * 4) * (6 + progress * 18);
        ctx.globalAlpha = flare * (1 - u * 0.6);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(x, y, ((i % 3) + 1) * 2.1, 0.7 + u * 0.55, -y * 0.012, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.scale(scaleFactor * sx, scaleFactor * sy);
    studio().bird(
      ctx,
      this.skin,
      91,
      this.age,
      this.wingAngle,
      0.06 + this.rotation * 0.12 + this.bank,
      -this.rotation,
      !this.isAlive,
      flare * (this.perfect ? 1 : 0.4),
      reducedMotion ? 0 : this.visor,
    );
    ctx.restore();
  }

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
    this.visor = 0;
    this.gateTime = -1;
    this.age = this.bank = this.bankSpeed = 0;
    this.hoverTime = 0;
    this.trailY = [];
    this.trailSampleTimer = 0;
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
    this.age += dt;
    this.bankSpeed += (-195 * this.bank - 15 * this.bankSpeed) * dt;
    this.bank += this.bankSpeed * dt;
    this.squashTimer = Math.max(0, this.squashTimer - dt);
  }
}
