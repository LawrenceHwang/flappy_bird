import { randomRange, randomPick } from '../utils/math';

export type ParticleKind = 'spark' | 'wisp' | 'feather' | 'ring';

/** Single particle state. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
  alpha: number;
  kind: ParticleKind;
  gravityScale: number;
  angle: number;
  spin: number;
}

/** Optional overrides when emitting a burst. */
export interface EmitConfig {
  speedMin?: number;
  speedMax?: number;
  lifeMin?: number;
  lifeMax?: number;
  radiusMin?: number;
  radiusMax?: number;
  /** Radians – if set particles spread in a cone around this angle. */
  direction?: number;
  kind?: ParticleKind;
  gravityScale?: number;
}

/** Slight downward pull applied to every particle. */
const PARTICLE_GRAVITY = 0.12;
/** Hard upper bound on live particles to avoid GC pressure. */
const MAX_PARTICLES = 120;

/**
 * Pre-allocated particle pool with burst emission.
 *
 * Dead particles are recycled in-place so no allocations occur during gameplay.
 */
export class ParticleEmitter {
  private particles: Particle[] = [];
  private activeCount: number = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push(this.deadParticle());
    }
  }

  /**
   * Spawn a burst of particles at a position.
   */
  emit(x: number, y: number, count: number, colors: readonly string[], config?: EmitConfig): void {
    const kind: ParticleKind = config?.kind ?? 'spark';
    const speedMin = config?.speedMin ?? 1;
    const speedMax = config?.speedMax ?? 4;
    const lifeMin = config?.lifeMin ?? 0.3;
    const lifeMax = config?.lifeMax ?? 0.8;
    const radiusMin = config?.radiusMin ?? 2;
    const radiusMax = config?.radiusMax ?? 5;
    const gravityScale =
      config?.gravityScale ?? (kind === 'wisp' ? 0.1 : kind === 'ring' ? 0 : kind === 'feather' ? 0.45 : 1);

    for (let i = 0; i < count; i++) {
      if (this.activeCount >= MAX_PARTICLES) break;

      const p = this.findDead();
      if (!p) break;

      const angle =
        config?.direction !== undefined
          ? config.direction + randomRange(-0.55, 0.55)
          : randomRange(0, Math.PI * 2);
      const speed = kind === 'ring' ? 0 : randomRange(speedMin, speedMax);

      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = randomRange(lifeMin, lifeMax);
      p.maxLife = p.life;
      p.radius = randomRange(radiusMin, radiusMax);
      p.color = randomPick(colors);
      p.alpha = 1;
      p.kind = kind;
      p.gravityScale = gravityScale;
      p.angle = angle;
      p.spin = randomRange(-7, 7);

      this.activeCount++;
    }
  }

  /** Advance all live particles. */
  update(dt: number): void {
    const step = dt * 60;

    for (const p of this.particles) {
      if (p.life <= 0) continue;

      if (p.kind === 'ring') {
        p.life -= dt;
        const progress = 1 - Math.max(0, p.life) / p.maxLife;
        p.alpha = 1 - progress;
      } else {
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vy += PARTICLE_GRAVITY * p.gravityScale * step;
        if (p.kind === 'wisp') {
          p.vx *= Math.pow(0.94, step);
          p.vy *= Math.pow(0.94, step);
        } else if (p.kind === 'feather') {
          p.vx *= Math.pow(0.97, step);
          p.angle += p.spin * dt;
        }
        p.life -= dt;
        const progress = 1 - Math.max(0, p.life) / p.maxLife;
        p.alpha = 1 - progress;
        p.radius = Math.max(0, p.radius - (p.kind === 'wisp' ? 0.015 : 0.026) * step);
      }

      if (p.life <= 0) {
        p.life = 0;
        this.activeCount--;
      }
    }
  }

  /** Render all live particles with tailored silhouettes. */
  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.particles) {
      if (p.life <= 0 || p.radius <= 0) continue;
      const progress = 1 - p.life / p.maxLife;

      if (p.kind === 'ring') {
        const r = p.radius * (0.4 + progress * 2.2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = p.alpha * 0.72;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.6, (1 - progress) * 2.6);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (p.kind === 'wisp') {
        // Subtle aerodynamic slipstream dash
        const heading = Math.atan2(p.vy, p.vx);
        const len = Math.max(4, p.radius * (2.6 + (1 - progress) * 2.2));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(heading);
        ctx.globalAlpha = p.alpha * 0.48;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, len, Math.max(0.6, p.radius * 0.28), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.kind === 'feather') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha * 0.92;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 250, 235, 0.45)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-p.radius * 1.7, 0);
        ctx.lineTo(p.radius * 1.7, 0);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Luminous spark with directional tail
      const speed = Math.hypot(p.vx, p.vy);
      const heading = Math.atan2(p.vy, p.vx);
      const tail = Math.max(p.radius * 1.3, speed * 2.1);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2.4);
      glow.addColorStop(0, p.color);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = p.alpha * 0.45;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(p.x, p.y);
      ctx.rotate(heading);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, tail, Math.max(0.7, p.radius * 0.42), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffdf4';
      ctx.globalAlpha = p.alpha * 0.85;
      ctx.beginPath();
      ctx.arc(tail * 0.25, 0, Math.max(0.6, p.radius * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Immediately kill every particle. */
  clear(): void {
    for (const p of this.particles) {
      p.life = 0;
    }
    this.activeCount = 0;
  }

  // ---- internals -------------------------------------------------------

  private findDead(): Particle | null {
    for (const p of this.particles) {
      if (p.life <= 0) return p;
    }
    return null;
  }

  private deadParticle(): Particle {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      radius: 0,
      color: '#000',
      alpha: 0,
      kind: 'spark',
      gravityScale: 1,
      angle: 0,
      spin: 0,
    };
  }
}
