import { AudioManager } from '../audio/AudioManager';
import { Background } from '../entities/Background';
import { ParticleEmitter } from '../entities/Particles';
import { studio } from '../graphics/flight-models';
import {
  chamferPath,
  drawButton,
  drawKeyLegend,
  drawPanel,
  drawSceneTitle,
  monoLabel,
} from '../graphics/ui-kit';
import { ScoreManager } from '../storage/ScoreManager';
import { COLORS } from '../utils/colors';
import { GAME_HEIGHT, GAME_WIDTH } from '../utils/constants';
import { clamp, easeOutCubic } from '../utils/math';
import type { Difficulty, GameMode, InputAction, Scene } from '../utils/types';

interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pointInRect(px: number, py: number, r: ButtonRect): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function toCanvasCoords(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (GAME_WIDTH / rect.width),
    y: (clientY - rect.top) * (GAME_HEIGHT / rect.height),
  };
}

function toTitleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export class GameOverScene implements Scene {
  private readonly score: number;
  private readonly isHighScore: boolean;
  private readonly mode: GameMode;
  private readonly onRetry: () => void;
  private readonly onMenu: () => void;
  private readonly difficulty?: Difficulty;
  private readonly level?: number;
  private readonly bestScore: number;

  private selectedIndex = 0;
  private elapsed = 0;
  private displayScore = 0;
  private scoreAnimDone = false;
  private reducedMotion = false;

  private particles: ParticleEmitter | null = null;
  private readonly retryButton: ButtonRect;
  private readonly menuButton: ButtonRect;
  private readonly meadow = new Background();

  private mouseX = -1;
  private mouseY = -1;
  private canvas: HTMLCanvasElement | null = null;

  private onMouseMove: ((e: MouseEvent) => void) | null = null;
  private onMouseClick: ((e: MouseEvent) => void) | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onTouchStart: ((e: TouchEvent) => void) | null = null;

  constructor(
    score: number,
    isHighScore: boolean,
    mode: GameMode,
    onRetry: () => void,
    onMenu: () => void,
    difficulty?: Difficulty,
    level?: number,
  ) {
    this.score = score;
    this.isHighScore = isHighScore;
    this.mode = mode;
    this.onRetry = onRetry;
    this.onMenu = onMenu;
    this.difficulty = difficulty;
    this.level = level;
    this.bestScore = Math.max(score, ScoreManager.getHighScore(mode, difficulty));

    const btnW = 204;
    const btnH = 48;
    const gap = 18;
    const totalW = btnW * 2 + gap;
    const startX = GAME_WIDTH / 2 - totalW / 2;
    const btnY = 316;

    this.retryButton = { x: startX, y: btnY, w: btnW, h: btnH };
    this.menuButton = { x: startX + btnW + gap, y: btnY, w: btnW, h: btnH };
  }

  enter(): void {
    this.elapsed = 0;
    this.displayScore = 0;
    this.scoreAnimDone = false;
    this.selectedIndex = 0;
    this.mouseX = -1;
    this.mouseY = -1;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.particles = new ParticleEmitter();

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;

    this.onMouseMove = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      if (pointInRect(pos.x, pos.y, this.retryButton)) this.selectedIndex = 0;
      else if (pointInRect(pos.x, pos.y, this.menuButton)) this.selectedIndex = 1;
      const hovered =
        pointInRect(pos.x, pos.y, this.retryButton) ||
        pointInRect(pos.x, pos.y, this.menuButton);
      this.canvas.style.cursor = hovered ? 'pointer' : '';
    };

    this.onMouseClick = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      if (pointInRect(pos.x, pos.y, this.retryButton)) this.onRetry();
      else if (pointInRect(pos.x, pos.y, this.menuButton)) this.onMenu();
    };

    this.onKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'Tab':
          e.preventDefault();
          this.selectedIndex = this.selectedIndex === 0 ? 1 : 0;
          break;
        case 'Enter':
          e.preventDefault();
          this.activateSelected();
          break;
        case 'Escape':
          e.preventDefault();
          this.onMenu();
          break;
      }
    };

    this.onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.canvas || e.touches.length === 0) return;
      const touch = e.touches[0];
      const pos = toCanvasCoords(this.canvas, touch.clientX, touch.clientY);
      if (pointInRect(pos.x, pos.y, this.retryButton)) this.onRetry();
      else if (pointInRect(pos.x, pos.y, this.menuButton)) this.onMenu();
    };

    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('click', this.onMouseClick);
    document.addEventListener('keydown', this.onKeyDown);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
  }

  exit(): void {
    if (this.canvas) this.canvas.style.cursor = '';
    if (this.canvas && this.onMouseMove)
      this.canvas.removeEventListener('mousemove', this.onMouseMove);
    if (this.canvas && this.onMouseClick)
      this.canvas.removeEventListener('click', this.onMouseClick);
    if (this.onKeyDown) document.removeEventListener('keydown', this.onKeyDown);
    if (this.canvas && this.onTouchStart)
      this.canvas.removeEventListener('touchstart', this.onTouchStart);

    this.onMouseMove = null;
    this.onMouseClick = null;
    this.onKeyDown = null;
    this.onTouchStart = null;
  }

  handleInput(action: InputAction): void {
    if (action === 'flap' || action === 'confirm') {
      this.activateSelected();
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.meadow.update(dt, 0);

    if (!this.scoreAnimDone) {
      const t = clamp(this.elapsed / 1.0, 0, 1);
      this.displayScore = Math.round(easeOutCubic(t) * this.score);
      if (t >= 1) {
        this.displayScore = this.score;
        this.scoreAnimDone = true;
      }
    }

    if (
      !this.reducedMotion &&
      this.isHighScore &&
      this.scoreAnimDone &&
      this.particles &&
      this.elapsed % 0.42 < dt
    ) {
      const px = GAME_WIDTH / 2 + (Math.random() - 0.5) * 220;
      const py = 148 + (Math.random() - 0.5) * 44;
      this.particles.emit(px, py, 5, COLORS.particles.reward, { kind: 'spark', speedMax: 2.6 });
    }

    this.particles?.update(dt);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const panel = { x: GAME_WIDTH / 2 - 244, y: 50, w: 488, h: 350 };
    const title = this.mode === 'story' && this.level !== undefined ? 'Flight ended' : 'Game Over';
    const skin = AudioManager.getInstance().birdSkin;
    const isEmber = skin === 'bee';

    this.meadow.render(ctx, undefined, undefined, true, this.reducedMotion);

    drawPanel(ctx, panel, {
      eyebrow: this.isHighScore ? 'FLIGHT LOG // NEW RECORD' : 'FLIGHT LOG // DEBRIEF',
      accent: this.isHighScore ? '#ffd264' : '#ff8c4a',
    });

    drawSceneTitle(ctx, {
      x: GAME_WIDTH / 2,
      y: panel.y + 56,
      title,
      width: 340,
    });

    // Left pilot portrait stage with luminous sunset halo ring
    const stageX = 312;
    const stageY = 216;
    ctx.save();
    const halo = ctx.createRadialGradient(stageX, stageY, 8, stageX, stageY, 64);
    halo.addColorStop(0, isEmber ? 'rgba(255, 130, 74, 0.34)' : 'rgba(255, 198, 114, 0.34)');
    halo.addColorStop(0.55, 'rgba(255, 146, 86, 0.12)');
    halo.addColorStop(1, 'rgba(255, 146, 86, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(stageX, stageY, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 220, 174, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(stageX, stageY, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(stageX, stageY - 6 + (this.reducedMotion ? 0 : Math.sin(this.elapsed * 3) * 3));
    studio().bird(
      ctx,
      skin,
      152,
      this.reducedMotion ? 0.3 : this.elapsed,
      this.reducedMotion ? 0.1 : 0.42 * Math.cos(this.elapsed * 5.2),
      -0.16,
      0.08,
    );
    ctx.restore();

    monoLabel(
      ctx,
      isEmber ? 'PILOT // EMBER' : 'PILOT // SWIFT',
      stageX,
      stageY + 62,
      9,
      'rgba(255, 224, 184, 0.72)',
      'center',
      '1.4px',
    );

    // Right telemetry score readout well
    const card = { x: 400, y: 152, w: 214, h: 132 };
    ctx.save();
    chamferPath(ctx, card, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.strokeStyle = this.isHighScore ? 'rgba(255, 212, 114, 0.45)' : 'rgba(255, 232, 206, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    monoLabel(ctx, 'FLIGHT SCORE', card.x + 16, card.y + 20, 9.5, 'rgba(220, 212, 235, 0.72)', 'left', '1.4px');

    if (this.isHighScore) {
      const ribbon = { x: card.x + card.w - 86, y: card.y + 10, w: 74, h: 18 };
      chamferPath(ctx, ribbon, 4);
      ctx.fillStyle = 'rgba(255, 194, 84, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#ffd06e';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      monoLabel(ctx, 'NEW BEST', ribbon.x + ribbon.w / 2, ribbon.y + 9.5, 8.5, '#ffe399', 'center', '1px');
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '400 58px Anton';
    const scoreGrad = ctx.createLinearGradient(0, card.y + 34, 0, card.y + 92);
    scoreGrad.addColorStop(0, '#ffe49e');
    scoreGrad.addColorStop(1, '#ff983c');
    ctx.fillStyle = scoreGrad;
    ctx.fillText(String(this.displayScore), card.x + 16, card.y + 66);

    // Subtle divider + Best / Mode row
    ctx.fillStyle = 'rgba(255, 232, 206, 0.12)';
    ctx.fillRect(card.x + 16, card.y + 102, card.w - 32, 1);

    monoLabel(
      ctx,
      this.getModeTag(),
      card.x + 16,
      card.y + 117,
      9,
      'rgba(226, 218, 240, 0.8)',
      'left',
      '0.9px',
    );
    monoLabel(
      ctx,
      `BEST ${String(this.bestScore).padStart(3, '0')}`,
      card.x + card.w - 16,
      card.y + 117,
      9,
      '#ffc97a',
      'right',
      '0.9px',
    );
    ctx.restore();

    drawButton(ctx, this.retryButton, {
      label: 'Retry Flight',
      hovered: pointInRect(this.mouseX, this.mouseY, this.retryButton),
      selected: this.selectedIndex === 0,
    });
    drawButton(ctx, this.menuButton, {
      label: 'Back to Menu',
      hovered: pointInRect(this.mouseX, this.mouseY, this.menuButton),
      selected: this.selectedIndex === 1,
    });

    drawKeyLegend(
      ctx,
      [
        { key: '← →', action: 'Select' },
        { key: 'ENTER', action: 'Confirm' },
        { key: 'ESC', action: 'Menu' },
      ],
      GAME_WIDTH / 2,
      panel.y + panel.h - 17,
      'center',
    );

    this.particles?.render(ctx);
  }

  private getModeTag(): string {
    if (this.mode === 'infinite' && this.difficulty) {
      return `INFINITE · ${toTitleCase(this.difficulty).toUpperCase()}`;
    }
    if (this.mode === 'story' && this.level !== undefined) {
      return `STORY · STAGE ${String(this.level).padStart(2, '0')}`;
    }
    return toTitleCase(this.mode).toUpperCase();
  }

  private activateSelected(): void {
    if (this.selectedIndex === 0) this.onRetry();
    else this.onMenu();
  }
}
