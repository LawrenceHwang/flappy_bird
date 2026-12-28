import { AudioManager } from '../audio/AudioManager';
import { Background } from '../entities/Background';
import { studio } from '../graphics/flight-models';
import { chamferPath, drawKeyLegend, monoLabel } from '../graphics/ui-kit';
import { ScoreManager } from '../storage/ScoreManager';
import type { InputAction, Scene } from '../utils/types';

type C = CanvasRenderingContext2D;

// [cx, cy, w, h]
const buttons = [
  [136, 320, 156, 48], // 0: Story Mode
  [306, 320, 156, 48], // 1: Infinite Mode
  [482, 362, 30, 30], // 2: Prev skin
  [622, 362, 30, 30], // 3: Next skin
  [703, 36, 32, 32], // 4: Sound toggle
  [746, 36, 32, 32], // 5: Fullscreen toggle
  [660, 36, 32, 32], // 6: Music toggle
];

function icon(c: C, path: string, color = 'white', width = 1.8) {
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(path));
}

function title(c: C, t: number, reducedMotion: boolean) {
  // Subtle tracked aviation eyebrow aligned with the left grid column
  monoLabel(c, 'HARBOR FLIGHT  //  TWILIGHT RUN', 72, 68, 9.5, 'rgba(255, 216, 160, 0.8)', 'left', '2.1px');
  c.save();
  c.fillStyle = '#ffae4a';
  c.fillRect(58, 67, 8, 2);
  c.restore();

  c.save();
  c.translate(76, 86);
  c.transform(1, 0, -0.15, 1, 0, 0);
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.font = '400 100px Anton';

  // Deep grounded twilight drop shadow
  c.shadowColor = 'rgba(8, 7, 24, 0.72)';
  c.shadowBlur = 20;
  c.shadowOffsetY = 6;

  // FLAPPY — crisp warm alabaster gradient
  const topGrad = c.createLinearGradient(0, 0, 0, 92);
  topGrad.addColorStop(0, '#fffef7');
  topGrad.addColorStop(0.75, '#fff4dc');
  topGrad.addColorStop(1, '#ffe2b6');
  c.fillStyle = topGrad;
  c.fillText('FLAPPY', 0, 0);

  // BIRD — glowing sunset amber-to-coral gradient
  const botGrad = c.createLinearGradient(0, 92, 0, 178);
  botGrad.addColorStop(0, '#ffdc7d');
  botGrad.addColorStop(0.45, '#ffa745');
  botGrad.addColorStop(1, '#f45b38');
  c.fillStyle = botGrad;
  c.fillText('BIRD', 0, 92);

  // Speed wing chevrons beside BIRD with subtle solar glint
  const x = c.measureText('BIRD').width + 13;
  c.translate(x, 108);
  const wingPath = new Path2D('M0 0 H93 L71 15 H0 Z M0 21 H62 L40 36 H0Z M0 42 H33 L11 57 H0Z');
  const wingGrad = c.createLinearGradient(0, 0, 94, 57);
  wingGrad.addColorStop(0, '#ffd872');
  wingGrad.addColorStop(0.65, '#ff9c3d');
  wingGrad.addColorStop(1, '#ff683b');
  c.fillStyle = wingGrad;
  c.fill(wingPath);

  if (!reducedMotion) {
    // Subtle periodic light sweep across the 3 speed bars
    const sweep = ((t * 0.42) % 2.4) - 0.6;
    if (sweep >= 0 && sweep <= 1.2) {
      c.save();
      c.clip(wingPath);
      const sx = -20 + sweep * 130;
      const glint = c.createLinearGradient(sx - 16, 0, sx + 16, 0);
      glint.addColorStop(0, 'rgba(255, 255, 240, 0)');
      glint.addColorStop(0.5, 'rgba(255, 252, 232, 0.55)');
      glint.addColorStop(1, 'rgba(255, 255, 240, 0)');
      c.fillStyle = glint;
      c.fillRect(0, 0, 96, 60);
      c.restore();
    }
  }
  c.restore();
}

function mode(c: C, i: number, active: boolean, hovered: boolean) {
  const [x, y, w, h] = buttons[i];
  const rect = { x: -w / 2, y: -h / 2, w, h };

  c.save();
  c.translate(x, y);

  if (active) {
    c.save();
    c.shadowColor = 'rgba(255, 162, 62, 0.45)';
    c.shadowBlur = 18;
    c.shadowOffsetY = 3;
    chamferPath(c, rect, 7);
    const fill = c.createLinearGradient(0, -h / 2, 0, h / 2);
    fill.addColorStop(0, '#ffc86e');
    fill.addColorStop(0.55, '#ffa242');
    fill.addColorStop(1, '#e87e2e');
    c.fillStyle = fill;
    c.fill();
    c.restore();

    c.save();
    chamferPath(c, rect, 7);
    c.clip();
    c.fillStyle = 'rgba(255, 252, 236, 0.35)';
    c.fillRect(-w / 2, -h / 2, w, 1.8);
    c.restore();

    chamferPath(c, rect, 7);
    c.strokeStyle = '#ffe6ae';
    c.lineWidth = 1.2;
    c.stroke();
  } else {
    chamferPath(c, rect, 7);
    const fill = c.createLinearGradient(0, -h / 2, 0, h / 2);
    fill.addColorStop(0, hovered ? 'rgba(38, 34, 68, 0.92)' : 'rgba(22, 21, 46, 0.86)');
    fill.addColorStop(1, hovered ? 'rgba(20, 19, 44, 0.96)' : 'rgba(13, 13, 30, 0.92)');
    c.fillStyle = fill;
    c.fill();

    chamferPath(c, rect, 7);
    c.strokeStyle = hovered ? 'rgba(255, 198, 122, 0.65)' : 'rgba(255, 224, 196, 0.34)';
    c.lineWidth = 1;
    c.stroke();
  }

  const color = active ? '#181124' : '#fff5e4';
  const subColor = active ? 'rgba(42, 20, 18, 0.72)' : 'rgba(218, 208, 232, 0.68)';

  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.font = '700 14.5px "Space Grotesk"';
  c.fillText(i ? 'Infinite Mode' : 'Story Mode', -28, -5);

  c.font = '500 8.5px "IBM Plex Mono"';
  c.letterSpacing = '1.1px';
  c.fillStyle = subColor;
  c.fillText(i ? 'ENDLESS RUN' : '20 STAGES', -28, 11);
  c.letterSpacing = '0px';

  c.translate(-51, 0);
  if (i) icon(c, 'M0 0 C-11 -15 -11 15 0 0 C11 -15 11 15 0 0', color, 1.9);
  else {
    c.fillStyle = color;
    c.fill(new Path2D('M-4 -6.5 L6.5 0 L-4 6.5 Z'));
  }
  c.restore();
}

export class MenuScene implements Scene {
  private background = new Background();
  private t = 0;
  private selected = 0;
  private hover = -1;
  private look = 0;
  private targetLook = 0;
  private turn = 0;
  private reducedMotion = false;
  private audio = AudioManager.getInstance();
  private canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  private best = Math.max(
    ScoreManager.getHighScore('story'),
    ScoreManager.getHighScore('infinite'),
  );
  private actions: (() => void)[];

  constructor(story: () => void, infinite: () => void) {
    this.actions = [
      story,
      infinite,
      () => this.change(-1),
      () => this.change(1),
      () => {
        this.audio.muted = !this.audio.muted;
      },
      () => {
        if (!document.fullscreenEnabled) return;
        const task = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        void task.catch(() => {});
      },
      () => {
        this.audio.musicEnabled = !this.audio.musicEnabled;
      },
    ];
  }

  private change(direction: number) {
    this.audio.birdSkin = this.audio.birdSkin === 'bee' ? 'default' : 'bee';
    this.turn = direction * Math.PI * 2;
    this.audio.playClick();
  }

  private move = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 800) / r.width;
    const y = ((e.clientY - r.top) * 450) / r.height;
    this.targetLook = (x - 400) / 1300;
    this.hover = buttons.findIndex(
      ([a, b, w, h]) => Math.abs(a - x) < w / 2 && Math.abs(b - y) < h / 2,
    );
    if (this.hover === 5 && !document.fullscreenEnabled) this.hover = -1;
    if (this.hover < 0 && Math.hypot(x - 552, y - 196) < 76) this.hover = 3;
    this.canvas.style.cursor = this.hover >= 0 ? 'pointer' : '';
    if (this.hover >= 0 && this.hover < 2) this.selected = this.hover;
  };

  private press = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.move(e);
    this.actions[this.hover]?.();
  };

  private touch = (e: TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  private key = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) {
      e.preventDefault();
      this.selected = 1 - this.selected;
      this.audio.playClick();
    }
    if (e.code === 'KeyS') this.change(1);
  };

  enter() {
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.best = Math.max(
      ScoreManager.getHighScore('story'),
      ScoreManager.getHighScore('infinite'),
    );
    this.canvas.addEventListener('pointermove', this.move);
    this.canvas.addEventListener('pointerdown', this.press);
    this.canvas.addEventListener('touchstart', this.touch, { passive: false });
    document.addEventListener('keydown', this.key);
  }

  exit() {
    this.canvas.style.cursor = '';
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerdown', this.press);
    this.canvas.removeEventListener('touchstart', this.touch);
    document.removeEventListener('keydown', this.key);
  }

  handleInput(a: InputAction) {
    if (a === 'flap' || a === 'confirm') this.actions[this.selected]();
  }

  update(dt: number) {
    this.t += dt;
    this.look += (this.targetLook - this.look) * (1 - Math.exp(-dt * 8));
    this.turn *= Math.exp(-dt * 9);
    this.background.update(dt, 0);
  }

  render(c: C) {
    const t = this.t;
    const isEmber = this.audio.birdSkin === 'bee';

    c.save();
    this.background.render(c, undefined, undefined, true, this.reducedMotion);
    c.textBaseline = 'middle';
    c.textAlign = 'center';

    title(c, t, this.reducedMotion);
    mode(c, 0, this.selected === 0, this.hover === 0);
    mode(c, 1, this.selected === 1, this.hover === 1);

    // Hero 3D pilot framed against the harbor sunset
    c.save();
    const bob = this.reducedMotion ? 0 : 5 * Math.sin(t * 2.5);
    c.translate(570, 198 + bob);
    studio().bird(
      c,
      this.audio.birdSkin,
      328,
      this.reducedMotion ? 0.4 : t,
      this.reducedMotion ? 0.1 : 0.18 + 0.43 * Math.cos(t * 3.8),
      -0.16 + this.look * 0.36 + (this.reducedMotion ? 0 : this.turn),
      0.055 + (this.reducedMotion ? 0 : 0.05 * Math.sin(t * 2.5)),
    );
    c.restore();

    // Top-left sleek telemetry Best Score pill (aligned to the x=58 left grid)
    c.save();
    const bestPill = { x: 58, y: 20, w: 120, h: 32 };
    chamferPath(c, bestPill, 6);
    c.fillStyle = 'rgba(13, 13, 30, 0.78)';
    c.fill();
    c.strokeStyle = 'rgba(255, 224, 186, 0.24)';
    c.lineWidth = 0.9;
    c.stroke();

    c.save();
    c.translate(74, 36);
    icon(
      c,
      'M-5.5 -6.5H5.5V-1.5 Q5.5 3.8 0 3.8 Q-5.5 3.8 -5.5 -1.5Z M-5.5 -4.5H-9 Q-9 0.8 -4.5 0.8 M5.5 -4.5H9 Q9 0.8 4.5 0.8 M0 3.8V7.5 M-3.8 7.5H3.8',
      '#ffb656',
      1.5,
    );
    c.restore();
    monoLabel(c, 'BEST', 89, 36.5, 9.5, 'rgba(255, 226, 186, 0.76)', 'left', '1.3px');
    c.textAlign = 'right';
    c.font = '700 15px "Space Grotesk"';
    c.fillStyle = '#fff8e8';
    c.fillText(String(this.best).padStart(4, '0'), bestPill.x + bestPill.w - 11, 36.5);
    c.restore();

    // Sleek pilot callsign selector badge
    c.save();
    const badgeRect = { x: 503, y: 347, w: 98, h: 30 };
    chamferPath(c, badgeRect, 6);
    c.fillStyle = 'rgba(12, 12, 30, 0.84)';
    c.fill();
    c.strokeStyle = isEmber ? 'rgba(72, 232, 224, 0.45)' : 'rgba(255, 178, 92, 0.42)';
    c.lineWidth = 1;
    c.stroke();

    // Pilot color signature LED pip
    c.fillStyle = isEmber ? '#3be6dc' : '#f2433a';
    c.beginPath();
    c.arc(badgeRect.x + 14, 362, 3.2, 0, Math.PI * 2);
    c.fill();

    c.textAlign = 'center';
    c.font = '700 12.5px "Space Grotesk"';
    c.letterSpacing = '1.8px';
    c.fillStyle = '#fff7e8';
    c.fillText(isEmber ? 'EMBER' : 'SWIFT', 556, 362.5);
    c.letterSpacing = '0px';
    c.restore();

    // Circular glass utility controls & skin switcher arrows
    for (let i = 2; i < buttons.length; i++) {
      if (i === 5 && !document.fullscreenEnabled) continue;
      const [x, y] = buttons[i];
      const isHover = this.hover === i;
      c.save();
      c.translate(x, y);
      if (isHover) {
        c.shadowColor = 'rgba(255, 162, 68, 0.45)';
        c.shadowBlur = 12;
      }
      c.fillStyle = isHover ? '#ff9f46' : 'rgba(15, 15, 34, 0.82)';
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.lineWidth = 0.9;
      c.strokeStyle = isHover ? '#ffe4a8' : 'rgba(255, 232, 206, 0.34)';
      c.stroke();

      const fg = isHover ? '#181124' : '#fff5e4';
      if (i < 4) {
        if (i === 2) c.scale(-1, 1);
        icon(c, 'M-2 -5L3 0L-2 5', fg, 1.9);
      }
      if (i === 4) {
        c.scale(0.78, 0.78);
        c.fillStyle = fg;
        c.fill(new Path2D('M-10 -3H-6L0 -9V9L-6 3H-10Z'));
        icon(
          c,
          this.audio.muted ? 'M4 -4L10 4M4 4L10 -4' : 'M4 -4Q8 0 4 4 M7 -7Q15 0 7 7',
          this.audio.muted ? '#ff7c68' : fg,
          1.9,
        );
      }
      if (i === 6) {
        icon(c, 'M-4 5V-5L6 -7V3 M-4 -2L6 -4', fg, 1.6);
        c.fillStyle = fg;
        for (const [u, v] of [
          [-6, 5],
          [4, 3],
        ]) {
          c.beginPath();
          c.ellipse(u, v, 3, 2.3, -0.3, 0, Math.PI * 2);
          c.fill();
        }
        if (!this.audio.musicEnabled) icon(c, 'M-8 -8L8 8', '#ff7c68', 2.4);
      }
      if (i === 5) icon(c, 'M-6.5 -2V-6.5H-2 M2 -6.5H6.5V-2 M6.5 2V6.5H2 M-2 6.5H-6.5V2', fg, 1.7);
      c.restore();
    }

    // Bottom keyboard keycap legend (or touch prompt on coarse pointers)
    if (matchMedia('(pointer: coarse)').matches) {
      monoLabel(c, 'TAP A MODE TO LAUNCH', 58, 416, 10, '#e8e0f2', 'left', '1.4px');
    } else {
      drawKeyLegend(
        c,
        [
          { key: '← →', action: 'Select mode' },
          { key: 'SPACE', action: 'Start' },
          { key: 'S', action: 'Switch pilot' },
        ],
        58,
        416,
        'left',
      );
    }

    c.restore();
  }
}
