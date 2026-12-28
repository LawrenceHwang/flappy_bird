import { AudioManager } from '../audio/AudioManager';
import { Background } from '../entities/Background';
import { studio } from '../graphics/flight-models';
import { ScoreManager } from '../storage/ScoreManager';
import type { InputAction, Scene } from '../utils/types';
type C = CanvasRenderingContext2D;

const buttons = [
  [133, 316, 150, 43],
  [297, 316, 150, 43],
  [482, 361, 30, 30],
  [622, 361, 30, 30],
  [703, 36, 32, 32],
  [746, 36, 32, 32],
  [660, 36, 32, 32],
];
function icon(c: C, path: string, color = 'white', width = 1.8) {
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(path));
}
function title(c: C) {
  c.save();
  c.translate(77, 90);
  c.transform(1, 0, -0.16, 1, 0, 0);
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.font = '400 100px Anton';
  c.fillStyle = '#fff5df';
  c.fillText('FLAPPY', 0, 0);
  const g = c.createLinearGradient(0, 91, 0, 176);
  g.addColorStop(0, '#ffcd66');
  g.addColorStop(1, '#ff6639');
  c.fillStyle = g;
  c.fillText('BIRD', 0, 93);
  const x = c.measureText('BIRD').width + 12;
  c.translate(x, 109);
  c.fill(new Path2D('M0 0 H93 L71 15 H0 Z M0 21 H62 L40 36 H0Z M0 42 H33 L11 57 H0Z'));
  c.restore();
}
function mode(c: C, i: number, active: boolean) {
  const [x, y, w, h] = buttons[i];
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, 4);
  c.fillStyle = active ? '#ffab49' : '#121129dc';
  c.fill();
  c.strokeStyle = active ? '#ffcd7c' : '#ffdcca80';
  c.lineWidth = 1;
  c.stroke();
  const color = active ? '#1b1426' : '#fff3e8';
  c.fillStyle = color;
  c.font = '700 14px "Space Grotesk"';
  c.fillText(i ? 'Infinite Mode' : 'Story Mode', 12, 0);
  c.translate(-50, 0);
  if (i) icon(c, 'M0 0 C-13 -18 -13 18 0 0 C13 -18 13 18 0 0', color, 2);
  else c.fill(new Path2D('M-5 -7 L6 0 L-5 7 Z'));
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
    const r = this.canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 800) / r.width,
      y = ((e.clientY - r.top) * 450) / r.height;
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
    c.save();
    this.background.render(c, undefined, undefined, true);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    title(c);
    mode(c, 0, this.selected === 0);
    mode(c, 1, this.selected === 1);
    c.save();
    c.translate(570, 198 + 5 * Math.sin(t * 2.5));
    studio().bird(
      c,
      this.audio.birdSkin,
      328,
      t,
      0.18 + 0.43 * Math.cos(t * 3.8),
      -0.16 + this.look * 0.36 + this.turn,
      0.055 + 0.05 * Math.sin(t * 2.5),
    );
    c.restore();
    c.font = '500 10px "IBM Plex Mono"';
    c.fillStyle = '#ffe6cc';
    c.save();
    c.translate(52, 36);
    icon(
      c,
      'M-6 -7H6V-2 Q6 4 0 4 Q-6 4 -6 -2Z M-6 -5H-10 Q-10 1 -5 1 M6 -5H10 Q10 1 5 1 M0 4V8 M-4 8H4',
      '#ffb254',
      1.6,
    );
    c.restore();
    c.textAlign = 'left';
    c.letterSpacing = '1.4px';
    c.fillText('BEST', 71, 36);
    c.font = '700 15px "Space Grotesk"';
    c.fillStyle = '#fff6e6';
    c.fillText(String(this.best).padStart(4, '0'), 110, 36);
    c.textAlign = 'center';
    c.font = '700 13px "Space Grotesk"';
    c.fillStyle = '#0b0b20cf';
    c.beginPath();
    c.roundRect(505, 346, 94, 30, 4);
    c.fill();
    c.fillStyle = '#fff7e8';
    c.fillText(this.audio.birdSkin === 'bee' ? 'EMBER' : 'SWIFT', 552, 361);
    c.letterSpacing = '0px';
    for (let i = 2; i < buttons.length; i++) {
      if (i === 5 && !document.fullscreenEnabled) continue;
      const [x, y] = buttons[i];
      c.save();
      c.translate(x, y);
      c.fillStyle = this.hover === i ? '#ff9349' : '#101027b3';
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 0.8;
      c.strokeStyle = '#ffeadc77';
      c.stroke();
      if (i < 4) {
        if (i === 2) c.scale(-1, 1);
        icon(c, 'M-2 -5L3 0L-2 5');
      }
      if (i === 4) {
        c.scale(0.78, 0.78);
        c.fillStyle = 'white';
        c.fill(new Path2D('M-10 -3H-6L0 -9V9L-6 3H-10Z'));
        icon(c, this.audio.muted ? 'M4 -4L10 4M4 4L10 -4' : 'M4 -4Q8 0 4 4 M7 -7Q15 0 7 7');
      }
      if (i === 6) {
        icon(c, 'M-4 5V-5L6 -7V3 M-4 -2L6 -4', 'white', 1.6);
        c.fillStyle = 'white';
        for (const [u, v] of [
          [-6, 5],
          [4, 3],
        ]) {
          c.beginPath();
          c.ellipse(u, v, 3, 2.3, -0.3, 0, Math.PI * 2);
          c.fill();
        }
        if (!this.audio.musicEnabled) icon(c, 'M-8 -8L8 8', '#ff935c', 2.5);
      }
      if (i === 5) icon(c, 'M-7 -2V-7H-2 M2 -7H7V-2 M7 2V7H2 M-2 7H-7V2');
      c.restore();
    }
    c.font = '500 10px "IBM Plex Mono"';
    c.textAlign = 'left';
    c.fillStyle = '#e4ddee';
    if (matchMedia('(pointer: coarse)').matches) {
      c.fillText('Tap a mode to start', 50, 416);
    } else {
      c.fillText('← →  Select mode', 50, 416);
      c.fillText('SPACE  Start', 177, 416);
      c.fillText('S  Switch bird', 282, 416);
    }
    c.restore();
  }
}
