import { Background } from '../entities/Background';
import { REWARD_META, rewardIcon } from '../graphics/assets';
import {
  drawButton,
  drawKeyLegend,
  drawPanel,
  drawSceneTitle,
  monoLabel,
  type ButtonTelemetry,
} from '../graphics/ui-kit';
import { ScoreManager } from '../storage/ScoreManager';
import { GAME_HEIGHT, GAME_WIDTH } from '../utils/constants';
import type { Difficulty, InputAction, RewardType, Scene } from '../utils/types';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DifficultyLayout {
  panel: ButtonRect;
  diffButtons: readonly ButtonRect[];
  backButton: ButtonRect;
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

/* ------------------------------------------------------------------ */
/*  Difficulty metadata                                                */
/* ------------------------------------------------------------------ */

interface DifficultyMeta {
  key: Difficulty;
  label: string;
  description: string;
  telemetry: ButtonTelemetry[];
}

function createDifficultyLayout(): DifficultyLayout {
  const panel = { x: 40, y: 112, w: 720, h: 248 };
  const dividerX = panel.x + 204;
  const cardW = 236;
  const cardH = 88;
  const gapX = 14;
  const gapY = 14;
  const gridX = dividerX + 16;
  const gridY = panel.y + 38;

  return {
    panel,
    diffButtons: [
      { x: gridX, y: gridY, w: cardW, h: cardH },
      { x: gridX + cardW + gapX, y: gridY, w: cardW, h: cardH },
      { x: gridX, y: gridY + cardH + gapY, w: cardW, h: cardH },
      { x: gridX + cardW + gapX, y: gridY + cardH + gapY, w: cardW, h: cardH },
    ],
    backButton: { x: GAME_WIDTH / 2 - 96, y: 374, w: 192, h: 38 },
  };
}

const DIFFICULTY_LAYOUT = createDifficultyLayout();

const DIFFICULTY_META: DifficultyMeta[] = [
  {
    key: 'easy',
    label: 'Easy',
    description: 'Wide openings, relaxed cruise',
    telemetry: [
      { label: 'SPEED', value: 0.32, color: '#67f2b4' },
      { label: 'TIGHTNESS', value: 0.25, color: '#6ee8ff' },
      { label: 'HAZARD', value: 0.18, color: '#ffcb6b' },
    ],
  },
  {
    key: 'medium',
    label: 'Medium',
    description: 'Balanced arcade tempo',
    telemetry: [
      { label: 'SPEED', value: 0.54, color: '#6ee8ff' },
      { label: 'TIGHTNESS', value: 0.52, color: '#ffcb6b' },
      { label: 'HAZARD', value: 0.42, color: '#ff9d4f' },
    ],
  },
  {
    key: 'hard',
    label: 'Hard',
    description: 'Moving gates, tighter gaps',
    telemetry: [
      { label: 'SPEED', value: 0.78, color: '#ff9d4f' },
      { label: 'TIGHTNESS', value: 0.78, color: '#ff6d6a' },
      { label: 'HAZARD', value: 0.8, color: '#ff4870' },
    ],
  },
  {
    key: 'impossible',
    label: 'Impossible',
    description: 'Maximum speed, zero margin',
    telemetry: [
      { label: 'SPEED', value: 1.0, color: '#ff4870' },
      { label: 'TIGHTNESS', value: 1.0, color: '#ff4870' },
      { label: 'HAZARD', value: 1.0, color: '#ff3460' },
    ],
  },
];

const REWARD_TYPES: readonly RewardType[] = ['multiplier', 'shield', 'slowmo', 'shrink'];

export class DifficultySelectScene implements Scene {
  private readonly onSelect: (difficulty: Difficulty) => void;
  private readonly onBack: () => void;

  /** 0–3 = difficulty buttons, 4 = back button */
  private selectedIndex = 1;
  private lastGridIndex = 1;
  private elapsed = 0;
  private reducedMotion = false;
  private bestScores: Record<Difficulty, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    impossible: 0,
  };

  private background: Background | null = null;

  private readonly diffButtons: ButtonRect[];
  private readonly backButton: ButtonRect;

  // Mouse state
  private mouseX = -1;
  private mouseY = -1;
  private canvas: HTMLCanvasElement | null = null;

  private onMouseMove: ((e: MouseEvent) => void) | null = null;
  private onMouseClick: ((e: MouseEvent) => void) | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onTouchStart: ((e: TouchEvent) => void) | null = null;

  constructor(onSelect: (difficulty: Difficulty) => void, onBack: () => void) {
    this.onSelect = onSelect;
    this.onBack = onBack;
    this.diffButtons = [...DIFFICULTY_LAYOUT.diffButtons];
    this.backButton = { ...DIFFICULTY_LAYOUT.backButton };
  }

  /* -------- lifecycle -------- */

  enter(): void {
    this.selectedIndex = 1;
    this.lastGridIndex = 1;
    this.elapsed = 0;
    this.mouseX = -1;
    this.mouseY = -1;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.background = new Background();
    this.bestScores = {
      easy: ScoreManager.getHighScore('infinite', 'easy'),
      medium: ScoreManager.getHighScore('infinite', 'medium'),
      hard: ScoreManager.getHighScore('infinite', 'hard'),
      impossible: ScoreManager.getHighScore('infinite', 'impossible'),
    };

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;

    this.onMouseMove = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.updateHoverIndex(pos.x, pos.y);
      const anyHover =
        this.diffButtons.some((r) => pointInRect(pos.x, pos.y, r)) ||
        pointInRect(pos.x, pos.y, this.backButton);
      this.canvas.style.cursor = anyHover ? 'pointer' : '';
    };

    this.onMouseClick = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      this.handleClick(pos.x, pos.y);
    };

    this.onKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault();
          this.moveSelection('right');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.moveSelection('left');
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.moveSelection('down');
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.moveSelection('up');
          break;
        case 'Tab':
          e.preventDefault();
          this.moveSelection('next');
          break;
        case 'Enter':
          e.preventDefault();
          this.activateSelected();
          break;
        case 'Escape':
          e.preventDefault();
          this.onBack();
          break;
      }
    };

    this.onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.canvas || e.touches.length === 0) return;
      const touch = e.touches[0];
      const pos = toCanvasCoords(this.canvas, touch.clientX, touch.clientY);
      this.handleClick(pos.x, pos.y);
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
    this.background?.update(dt, 0.38);
  }

  render(ctx: CanvasRenderingContext2D): void {
    this.background?.render(ctx, undefined, undefined, true, this.reducedMotion);

    drawSceneTitle(ctx, {
      eyebrow: 'INFINITE MODE  //  FLIGHT BRIEFING',
      title: 'Choose a challenge',
      x: 400,
      y: 66,
    });

    const p = DIFFICULTY_LAYOUT.panel;
    drawPanel(ctx, p, { eyebrow: 'TIER SELECT // HARBOR CORRIDOR' });

    // Subtle vertical divider between Power-ups column and Difficulty grid
    const divX = p.x + 204;
    const divGrad = ctx.createLinearGradient(0, p.y + 34, 0, p.y + p.h - 20);
    divGrad.addColorStop(0, 'rgba(255, 224, 188, 0)');
    divGrad.addColorStop(0.2, 'rgba(255, 224, 188, 0.2)');
    divGrad.addColorStop(0.8, 'rgba(255, 224, 188, 0.2)');
    divGrad.addColorStop(1, 'rgba(255, 224, 188, 0)');
    ctx.fillStyle = divGrad;
    ctx.fillRect(divX, p.y + 34, 1, p.h - 54);

    // Left column: Flight Power-Ups briefing cards
    monoLabel(ctx, 'IN-FLIGHT SYSTEMS', p.x + 22, p.y + 42, 9.5, '#ffcb80', 'left', '1.5px');
    REWARD_TYPES.forEach((type, i) => {
      const meta = REWARD_META[type];
      const ry = p.y + 62 + i * 44;
      // Subtle recessed slot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.roundRect(p.x + 20, ry, 168, 36, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 232, 206, 0.1)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.drawImage(rewardIcon(type), p.x + 26, ry + 3, 30, 30);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 12.5px "Space Grotesk"';
      ctx.fillStyle = '#fff6e4';
      ctx.fillText(meta.name, p.x + 64, ry + 13);
      monoLabel(ctx, meta.short, p.x + 64, ry + 26, 8.5, meta.primary, 'left', '0.9px');
    });

    // Right 2x2 difficulty cards with telemetry bars + personal best
    this.diffButtons.forEach((r, i) => {
      const meta = DIFFICULTY_META[i];
      const best = this.bestScores[meta.key];
      drawButton(ctx, r, {
        label: meta.label,
        subtitle: meta.description,
        badge: best > 0 ? `BEST ${String(best).padStart(3, '0')}` : 'BEST —',
        telemetry: meta.telemetry,
        selected: this.selectedIndex === i,
        hovered: pointInRect(this.mouseX, this.mouseY, r),
      });
    });

    drawButton(ctx, this.backButton, {
      label: 'Back to Menu',
      selected: this.selectedIndex === 4,
      hovered: pointInRect(this.mouseX, this.mouseY, this.backButton),
      compact: true,
    });

    drawKeyLegend(
      ctx,
      [
        { key: '↑ ↓ ← →', action: 'Select' },
        { key: 'ENTER', action: 'Launch' },
        { key: 'ESC', action: 'Back' },
      ],
      400,
      432,
      'center',
    );
  }

  /* -------- private -------- */

  private updateHoverIndex(px: number, py: number): void {
    for (let i = 0; i < this.diffButtons.length; i++) {
      if (pointInRect(px, py, this.diffButtons[i])) {
        this.selectedIndex = i;
        this.lastGridIndex = i;
        return;
      }
    }
    if (pointInRect(px, py, this.backButton)) {
      this.selectedIndex = 4;
    }
  }

  private handleClick(px: number, py: number): void {
    for (let i = 0; i < this.diffButtons.length; i++) {
      if (pointInRect(px, py, this.diffButtons[i])) {
        this.lastGridIndex = i;
        this.onSelect(DIFFICULTY_META[i].key);
        return;
      }
    }
    if (pointInRect(px, py, this.backButton)) {
      this.onBack();
    }
  }

  private activateSelected(): void {
    if (this.selectedIndex < 4) {
      this.lastGridIndex = this.selectedIndex;
      this.onSelect(DIFFICULTY_META[this.selectedIndex].key);
    } else {
      this.onBack();
    }
  }

  private moveSelection(direction: 'left' | 'right' | 'up' | 'down' | 'next'): void {
    if (direction === 'next') {
      this.selectedIndex = (this.selectedIndex + 1) % 5;
      if (this.selectedIndex < 4) this.lastGridIndex = this.selectedIndex;
      return;
    }

    if (this.selectedIndex === 4) {
      if (direction === 'up') {
        this.selectedIndex = this.lastGridIndex >= 2 ? this.lastGridIndex : 2;
      }
      return;
    }

    const row = Math.floor(this.selectedIndex / 2);
    const col = this.selectedIndex % 2;

    switch (direction) {
      case 'left':
        if (col > 0) this.selectedIndex -= 1;
        break;
      case 'right':
        if (col < 1) this.selectedIndex += 1;
        break;
      case 'up':
        if (row > 0) this.selectedIndex -= 2;
        break;
      case 'down':
        if (row < 1) this.selectedIndex += 2;
        else this.selectedIndex = 4;
        break;
    }

    if (this.selectedIndex < 4) {
      this.lastGridIndex = this.selectedIndex;
    }
  }
}
