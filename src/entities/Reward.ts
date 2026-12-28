import { REWARD_META, rewardIcon } from '../graphics/assets';
import type { AABB, RewardType } from '../utils/types';

const REWARD_SIZE = 30;
const FLOAT_AMPLITUDE = 4;
const FLOAT_SPEED = 3;
const GLOW_SPEED = 4;

export class Reward {
  public x: number;
  public y: number;
  public readonly type: RewardType;
  public collected: boolean = false;
  public readonly width: number = REWARD_SIZE;
  public readonly height: number = REWARD_SIZE;

  private baseY: number;
  private time = 0;
  private rotationAngle = 0;

  constructor(x: number, y: number, type: RewardType) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.type = type;
  }

  update(dt: number, scrollSpeed: number): void {
    this.x -= scrollSpeed * dt * 60;
    this.time += dt;
    this.y = this.baseY + Math.sin(this.time * FLOAT_SPEED) * FLOAT_AMPLITUDE;
    this.rotationAngle += dt * 1.15;
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.collected) return;

    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * GLOW_SPEED);
    const meta = REWARD_META[this.type];

    ctx.save();
    // Soft radial beacon aura
    const auraR = this.width * (0.95 + pulse * 0.16);
    const aura = ctx.createRadialGradient(cx, cy, 3, cx, cy, auraR);
    aura.addColorStop(0, meta.primary + '70');
    aura.addColorStop(0.52, meta.deep + '28');
    aura.addColorStop(1, meta.deep + '00');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Precision orbiting telemetry arcs (distinct enclosing silhouette)
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(cx, cy);
    ctx.save();
    ctx.rotate(this.rotationAngle);
    ctx.strokeStyle = meta.primary;
    ctx.globalAlpha = 0.55 + pulse * 0.3;
    ctx.lineWidth = 1.4;
    const ringR = this.width * 0.67;
    for (let i = 0; i < 2; i++) {
      const start = i * Math.PI + 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, start, start + 1.05);
      ctx.stroke();
    }
    // Orbiting specular glint pip
    ctx.fillStyle = '#fffaf0';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(Math.cos(0.25) * ringR, Math.sin(0.25) * ringR, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gently breathing emblem (subtle perspective rock)
    const breathe = 0.95 + 0.05 * Math.cos(this.rotationAngle * 2.2);
    ctx.scale(breathe, 1);
    ctx.drawImage(
      rewardIcon(this.type),
      -this.width * 0.6,
      -this.height * 0.6,
      this.width * 1.2,
      this.height * 1.2,
    );
    ctx.restore();
  }

  getHitbox(): AABB {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }

  isOffScreen(): boolean {
    return this.x + this.width < 0;
  }
}
