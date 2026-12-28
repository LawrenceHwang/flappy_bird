import { Background } from '../entities/Background';
import { drawButton, drawPanel, drawSceneTitle, label } from '../graphics/ui-kit';
import { rewardIcon } from '../graphics/assets';
import { GAME_HEIGHT, GAME_WIDTH } from '../utils/constants';
import type { Difficulty, InputAction, Scene } from '../utils/types';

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
}
function createDifficultyLayout(): DifficultyLayout {
  const panel = { x: 44, y: 120, w: 712, h: 236 };
  const dividerX = panel.x + 190;
  const cardW = 234;
  const cardH = 82;
  const gapX = 16;
  const gapY = 14;
  const gridX = dividerX + 20;
  const gridY = panel.y + 34;
  const footer = { y: 369 };

  return {
    panel,

    diffButtons: [
      { x: gridX, y: gridY, w: cardW, h: cardH },
      { x: gridX + cardW + gapX, y: gridY, w: cardW, h: cardH },
      { x: gridX, y: gridY + cardH + gapY, w: cardW, h: cardH },
      { x: gridX + cardW + gapX, y: gridY + cardH + gapY, w: cardW, h: cardH },
    ],

    backButton: { x: GAME_WIDTH / 2 - 98, y: footer.y + 4, w: 196, h: 40 },
  };
}

const DIFFICULTY_LAYOUT = createDifficultyLayout();

const DIFFICULTY_META: DifficultyMeta[] = [
  {
    key: 'easy',
    label: 'Easy',
    description: 'Wide gates, slower scroll',
  },
  {
    key: 'medium',
    label: 'Medium',
    description: 'Balanced pace',
  },
  {
    key: 'hard',
    label: 'Hard',
    description: 'Moving pipes, tighter gaps',
  },
  {
    key: 'impossible',
    label: 'Impossible',
    description: 'Max speed, no mercy',
  },
];

export class DifficultySelectScene implements Scene {
  private readonly onSelect: (difficulty: Difficulty) => void;
  private readonly onBack: () => void;

  /** 0–3 = difficulty buttons, 4 = back button */
  private selectedIndex = 1;
  private lastGridIndex = 1;
  private elapsed = 0;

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

  /** Register mouse/keyboard listeners. */
  enter(): void {
    this.selectedIndex = 1;
    this.lastGridIndex = 1;
    this.elapsed = 0;
    this.mouseX = -1;
    this.mouseY = -1;
    this.background = new Background();

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;

    this.onMouseMove = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.updateHoverIndex(pos.x, pos.y);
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

  /** Remove listeners. */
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

  /** Abstract input forwarding. */
  handleInput(action: InputAction): void {
    if (action === 'flap' || action === 'confirm') {
      this.activateSelected();
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.background?.update(dt, 0.45);
  }

  /** Draw the difficulty selection screen. */
  render(ctx: CanvasRenderingContext2D): void {
    this.background?.render(ctx, undefined, undefined, true);
    drawSceneTitle(ctx, { title: 'Choose a challenge', x: 400, y: 72 });
    drawPanel(ctx, DIFFICULTY_LAYOUT.panel);
    label(ctx, 'Power-ups', 140, 149, 19);
    const types = ['multiplier', 'shield', 'slowmo', 'shrink'] as const;
    types.forEach((type, i) => {
      const x = 99 + (i % 2) * 82,
        y = 196 + Math.floor(i / 2) * 82;
      ctx.drawImage(rewardIcon(type), x - 21, y - 21, 42, 42);
      label(ctx, ['2× Score', 'Shield', 'Slow motion', 'Shrink'][i], x, y + 32, 12);
    });
    this.diffButtons.forEach((r, i) =>
      drawButton(ctx, r, {
        label: DIFFICULTY_META[i].label,
        subtitle: DIFFICULTY_META[i].description,
        selected: this.selectedIndex === i,
        hovered: pointInRect(this.mouseX, this.mouseY, r),
      }),
    );
    drawButton(ctx, this.backButton, {
      label: 'Back to Menu',
      selected: this.selectedIndex === 4,
    });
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
        if (col > 0) {
          this.selectedIndex -= 1;
        }
        break;
      case 'right':
        if (col < 1) {
          this.selectedIndex += 1;
        }
        break;
      case 'up':
        if (row > 0) {
          this.selectedIndex -= 2;
        }
        break;
      case 'down':
        if (row < 1) {
          this.selectedIndex += 2;
        } else {
          this.selectedIndex = 4;
        }
        break;
    }

    if (this.selectedIndex < 4) {
      this.lastGridIndex = this.selectedIndex;
    }
  }

  /* -------- rendering -------- */
}
