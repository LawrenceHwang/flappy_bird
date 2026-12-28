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
import { COLORS } from '../utils/colors';
import { GAME_HEIGHT, GAME_WIDTH } from '../utils/constants';
import { clamp, easeOutCubic } from '../utils/math';
import type { InputAction, Scene } from '../utils/types';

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

const MAX_LEVEL = 20;

export class LevelCompleteScene implements Scene {
  private readonly level: number;
  private readonly score: number;
  private readonly onNextLevel: () => void;
  private readonly onMenu: () => void;

  private selectedIndex = 0;
  private elapsed = 0;
  private displayScore = 0;
  private scoreAnimDone = false;
  private reducedMotion = false;

  private particles: ParticleEmitter | null = null;
  private readonly isVictory: boolean;
  private readonly meadow = new Background();

  private readonly primaryButton: ButtonRect;
  private readonly menuButton: ButtonRect;

  private mouseX = -1;
  private mouseY = -1;
  private canvas: HTMLCanvasElement | null = null;

  private onMouseMove: ((e: MouseEvent) => void) | null = null;
  private onMouseClick: ((e: MouseEvent) => void) | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onTouchStart: ((e: TouchEvent) => void) | null = null;

  constructor(level: number, score: number, onNextLevel: () => void, onMenu: () => void) {
    this.level = level;
    this.score = score;
    this.onNextLevel = onNextLevel;
    this.onMenu = onMenu;
    this.isVictory = level >= MAX_LEVEL;

    const btnW = 204;
    const btnH = 48;
    const gap = 18;
    const totalW = btnW * 2 + gap;
    const startX = GAME_WIDTH / 2 - totalW / 2;
    const btnY = 316;

    this.primaryButton = { x: startX, y: btnY, w: btnW, h: btnH };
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
      if (pointInRect(pos.x, pos.y, this.primaryButton)) this.selectedIndex = 0;
      else if (pointInRect(pos.x, pos.y, this.menuButton)) this.selectedIndex = 1;
      const hovered =
        pointInRect(pos.x, pos.y, this.primaryButton) ||
        pointInRect(pos.x, pos.y, this.menuButton);
      this.canvas.style.cursor = hovered ? 'pointer' : '';
    };

    this.onMouseClick = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      if (pointInRect(pos.x, pos.y, this.primaryButton)) this.activatePrimary();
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
      if (pointInRect(pos.x, pos.y, this.primaryButton)) this.activatePrimary();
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
      const t = clamp(this.elapsed / 0.95, 0, 1);
      this.displayScore = Math.round(easeOutCubic(t) * this.score);
      if (t >= 1) {
        this.displayScore = this.score;
        this.scoreAnimDone = true;
      }
    }

    if (!this.reducedMotion && this.particles && this.elapsed % 0.34 < dt) {
      const px = GAME_WIDTH / 2 + (Math.random() - 0.5) * 300;
      const py = 76 + Math.random() * 54;
      this.particles.emit(px, py, 5, COLORS.particles.reward, { kind: 'spark', speedMax: 2.5 });
    }

    this.particles?.update(dt);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const panel = { x: GAME_WIDTH / 2 - 244, y: 50, w: 488, h: 350 };
    const skin = AudioManager.getInstance().birdSkin;
    const isEmber = skin === 'bee';

    this.meadow.render(ctx, undefined, undefined, true, this.reducedMotion);

    drawPanel(ctx, panel, {
      eyebrow: this.isVictory ? 'CAMPAIGN COMPLETE // HARBOR MASTERED' : 'SECTOR CLEARED // STORY MODE',
      accent: this.isVictory ? '#ffd264' : '#45f0ff',
    });

    drawSceneTitle(ctx, {
      x: GAME_WIDTH / 2,
      y: panel.y + 56,
      title: this.isVictory ? 'Victory!' : `Level ${this.level} Complete`,
      width: this.isVictory ? 260 : 370,
    });

    // Left pilot stage with turquoise/gold celebratory halo
    const stageX = 312;
    const stageY = 216;
    ctx.save();
    const halo = ctx.createRadialGradient(stageX, stageY, 8, stageX, stageY, 66);
    halo.addColorStop(0, this.isVictory ? 'rgba(255, 214, 108, 0.42)' : 'rgba(69, 240, 255, 0.32)');
    halo.addColorStop(0.55, 'rgba(255, 190, 112, 0.14)');
    halo.addColorStop(1, 'rgba(69, 240, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(stageX, stageY, 66, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.isVictory ? 'rgba(255, 218, 128, 0.36)' : 'rgba(116, 242, 255, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(stageX, stageY, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(stageX, stageY - 6 + (this.reducedMotion ? 0 : Math.sin(this.elapsed * 3.4) * 3.5));
    studio().bird(
      ctx,
      skin,
      152,
      this.reducedMotion ? 0.3 : this.elapsed,
      this.reducedMotion ? 0.1 : 0.48 * Math.cos(this.elapsed * 6.2),
      -0.16,
      0.12,
    );
    ctx.restore();

    monoLabel(
      ctx,
      isEmber ? 'PILOT // EMBER' : 'PILOT // SWIFT',
      stageX,
      stageY + 62,
      9,
      'rgba(182, 246, 255, 0.8)',
      'center',
      '1.4px',
    );

    // Right score + campaign progress readout
    const card = { x: 400, y: 152, w: 214, h: 132 };
    ctx.save();
    chamferPath(ctx, card, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 242, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    monoLabel(ctx, 'STAGE SCORE', card.x + 16, card.y + 20, 9.5, 'rgba(220, 212, 235, 0.72)', 'left', '1.4px');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '400 58px Anton';
    const scoreGrad = ctx.createLinearGradient(0, card.y + 34, 0, card.y + 92);
    scoreGrad.addColorStop(0, '#ffe8a8');
    scoreGrad.addColorStop(1, '#ff9c3e');
    ctx.fillStyle = scoreGrad;
    ctx.fillText(String(this.displayScore), card.x + 16, card.y + 62);

    // Campaign progression meter
    const progX = card.x + 16;
    const progY = card.y + 101;
    const progW = card.w - 32;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(progX, progY, progW, 4, 2);
    ctx.fill();
    ctx.fillStyle = this.isVictory ? '#ffd264' : '#45f0ff';
    ctx.beginPath();
    ctx.roundRect(progX, progY, progW * (this.level / MAX_LEVEL), 4, 2);
    ctx.fill();

    monoLabel(
      ctx,
      this.isVictory ? 'ALL STAGES CLEARED' : `CAMPAIGN PROGRESS`,
      progX,
      card.y + 118,
      8.5,
      'rgba(220, 214, 236, 0.72)',
      'left',
      '0.9px',
    );
    monoLabel(
      ctx,
      `${String(this.level).padStart(2, '0')} / ${MAX_LEVEL}`,
      card.x + card.w - 16,
      card.y + 118,
      9,
      this.isVictory ? '#ffe28a' : '#7cf6ff',
      'right',
      '0.9px',
    );
    ctx.restore();

    drawButton(ctx, this.primaryButton, {
      label: this.isVictory ? 'Play Again' : 'Next Level',
      hovered: pointInRect(this.mouseX, this.mouseY, this.primaryButton),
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

  private activatePrimary(): void {
    this.onNextLevel();
  }

  private activateSelected(): void {
    if (this.selectedIndex === 0) this.activatePrimary();
    else this.onMenu();
  }
}
