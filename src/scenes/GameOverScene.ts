import { studio } from '../graphics/flight-models';
import { AudioManager } from '../audio/AudioManager';
import type { Scene, InputAction, GameMode, Difficulty } from '../utils/types';
import { COLORS } from '../utils/colors';
import { GAME_WIDTH, GAME_HEIGHT } from '../utils/constants';
import { clamp, easeOutCubic } from '../utils/math';
import { ParticleEmitter } from '../entities/Particles';
import { Background } from '../entities/Background';
import { drawButton, drawPanel, drawSceneTitle, label } from '../graphics/ui-kit';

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

  private selectedIndex = 0;
  private elapsed = 0;
  private displayScore = 0;
  private scoreAnimDone = false;

  private particles: ParticleEmitter | null = null;
  private readonly retryButton: ButtonRect;
  private readonly menuButton: ButtonRect;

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

    const btnW = 198;
    const btnH = 52;
    const gap = 20;
    const totalW = btnW * 2 + gap;
    const startX = GAME_WIDTH / 2 - totalW / 2;
    const btnY = 318;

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
      const t = clamp(this.elapsed / 1.2, 0, 1);
      this.displayScore = Math.round(easeOutCubic(t) * this.score);
      if (t >= 1) {
        this.displayScore = this.score;
        this.scoreAnimDone = true;
      }
    }

    if (this.isHighScore && this.scoreAnimDone && this.particles && this.elapsed % 0.4 < dt) {
      const px = GAME_WIDTH / 2 + (Math.random() - 0.5) * 200;
      const py = 160 + (Math.random() - 0.5) * 40;
      this.particles.emit(px, py, 6, COLORS.particles.reward);
    }

    this.particles?.update(dt);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const panel = { x: GAME_WIDTH / 2 - 228, y: GAME_HEIGHT / 2 - 162, w: 456, h: 324 };
    const title = this.mode === 'story' && this.level !== undefined ? 'Flight ended' : 'Game Over';

    this.meadow.render(ctx, undefined, undefined, true);

    drawPanel(ctx, panel);
    drawSceneTitle(ctx, {
      x: GAME_WIDTH / 2,
      y: panel.y + 54,
      title,
      width: 340,
    });

    ctx.save();
    ctx.translate(333, 201 + Math.sin(this.elapsed * 3) * 3);
    studio().bird(
      ctx,
      AudioManager.getInstance().birdSkin,
      156,
      this.elapsed,
      0.45 * Math.cos(this.elapsed * 6),
      -0.16,
      0.1,
    );
    ctx.restore();
    this.renderScoreCard(ctx, panel.y + 112);
    this.renderInfoChip(ctx, panel.y + 214);

    drawButton(ctx, this.retryButton, {
      label: 'Retry',
      hovered: pointInRect(this.mouseX, this.mouseY, this.retryButton),
      selected: this.selectedIndex === 0,
    });
    drawButton(ctx, this.menuButton, {
      label: 'Back to Menu',
      hovered: pointInRect(this.mouseX, this.mouseY, this.menuButton),
      selected: this.selectedIndex === 1,
    });

    this.particles?.render(ctx);
  }

  private readonly meadow = new Background();
  private renderScoreCard(ctx: CanvasRenderingContext2D, topY: number): void {
    label(ctx, 'SCORE', 459, topY, 14);
    label(ctx, String(this.displayScore), 459, topY + 52, 62, '#ffad4c');
  }
  private renderInfoChip(ctx: CanvasRenderingContext2D, y: number): void {
    const text = this.getInfoChipText();

    label(ctx, text, 400, y, 15);
  }

  private getInfoChipText(): string {
    const modeText =
      this.mode === 'infinite' && this.difficulty
        ? `Infinite • ${toTitleCase(this.difficulty)}`
        : this.mode === 'story' && this.level !== undefined
          ? `Story • Level ${this.level}`
          : toTitleCase(this.mode);

    return this.isHighScore ? `New Best • ${modeText}` : modeText;
  }

  private activateSelected(): void {
    if (this.selectedIndex === 0) this.onRetry();
    else this.onMenu();
  }
}
