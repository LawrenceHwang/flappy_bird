import type { RewardType } from '../utils/types';

const icons = new Map<RewardType, HTMLCanvasElement>();

export const REWARD_META: Record<
  RewardType,
  { name: string; short: string; primary: string; deep: string; glow: string }
> = {
  multiplier: {
    name: '2× Score',
    short: 'DOUBLE PTS',
    primary: '#ffdc64',
    deep: '#e87816',
    glow: 'rgba(255, 206, 86, 0.5)',
  },
  shield: {
    name: 'Shield',
    short: '1 HIT GUARD',
    primary: '#6ee8ff',
    deep: '#197ae6',
    glow: 'rgba(92, 224, 255, 0.5)',
  },
  slowmo: {
    name: 'Slow motion',
    short: 'HALF SPEED',
    primary: '#c9a3ff',
    deep: '#7c44e8',
    glow: 'rgba(186, 136, 255, 0.5)',
  },
  shrink: {
    name: 'Shrink',
    short: 'MICRO FRAME',
    primary: '#67f2b4',
    deep: '#06a694',
    glow: 'rgba(84, 238, 174, 0.5)',
  },
};

function drawPolygon(c: CanvasRenderingContext2D, sides: number, r: number, phase = 0) {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = phase + (i * Math.PI * 2) / sides;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

export function rewardIcon(type: RewardType): HTMLCanvasElement {
  const cached = icons.get(type);
  if (cached) return cached;

  const el = document.createElement('canvas');
  el.width = el.height = 120;
  const c = el.getContext('2d')!;
  c.scale(3, 3);
  c.translate(20, 20);

  const { primary, deep } = REWARD_META[type];
  const rimGrad = c.createLinearGradient(-14, -18, 14, 18);
  rimGrad.addColorStop(0, '#fff9e6');
  rimGrad.addColorStop(0.28, primary);
  rimGrad.addColorStop(1, deep);

  const coreGrad = c.createRadialGradient(-4, -6, 2, 0, 2, 19);
  coreGrad.addColorStop(0, '#2a2848');
  coreGrad.addColorStop(0.65, '#15142a');
  coreGrad.addColorStop(1, '#0c0b1b');

  // Distinct enclosing silhouette per power-up so each reads instantly
  c.save();
  if (type === 'shield') {
    // Enclosing rounded shield housing
    c.beginPath();
    c.moveTo(0, -17.5);
    c.quadraticCurveTo(15.5, -14.5, 16, -2);
    c.quadraticCurveTo(15.5, 11.5, 0, 17.8);
    c.quadraticCurveTo(-15.5, 11.5, -16, -2);
    c.quadraticCurveTo(-15.5, -14.5, 0, -17.5);
    c.closePath();
  } else if (type === 'multiplier') {
    // Faceted 8-sided aviation badge
    drawPolygon(c, 8, 17.6, Math.PI / 8);
  } else if (type === 'slowmo') {
    // Precision chronometer housing
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
  } else {
    // Chamfered 6-sided precision aperture
    drawPolygon(c, 6, 17.8, Math.PI / 6);
  }
  c.fillStyle = coreGrad;
  c.fill();

  // Inner tint glow
  const innerTint = c.createRadialGradient(0, -4, 1, 0, 0, 16);
  innerTint.addColorStop(0, primary + '42');
  innerTint.addColorStop(1, primary + '00');
  c.fillStyle = innerTint;
  c.fill();

  // Metallic outer rim
  c.strokeStyle = rimGrad;
  c.lineWidth = 2.1;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();

  // Exposed upper-left specular glint curve
  c.save();
  c.clip();
  const sheen = c.createLinearGradient(-16, -16, 4, 4);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = sheen;
  c.beginPath();
  c.ellipse(-5, -9, 15, 7, -0.45, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.restore();

  // Crisp inner emblem
  c.save();
  c.fillStyle = primary;
  c.strokeStyle = primary;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  if (type === 'multiplier') {
    c.font = '700 15.5px "Space Grotesk"';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff5d6';
    c.fillText('×2', 0, 1);
  } else if (type === 'shield') {
    const emblemGrad = c.createLinearGradient(0, -9, 0, 10);
    emblemGrad.addColorStop(0, '#dffaff');
    emblemGrad.addColorStop(0.45, primary);
    emblemGrad.addColorStop(1, deep);
    c.fillStyle = emblemGrad;
    c.beginPath();
    c.moveTo(0, -9.5);
    c.lineTo(8.2, -6.2);
    c.quadraticCurveTo(8.5, 4.5, 0, 9.8);
    c.quadraticCurveTo(-8.5, 4.5, -8.2, -6.2);
    c.closePath();
    c.fill();
    // Crisp specular highlight arc on the shield curve
    c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(-5.2, -4.4);
    c.quadraticCurveTo(-5.2, 1.5, -1.2, 5.2);
    c.stroke();
  } else if (type === 'slowmo') {
    // Chronometer dial ticks
    c.strokeStyle = 'rgba(220, 200, 255, 0.48)';
    c.lineWidth = 1.1;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
      c.lineTo(Math.cos(a) * 11.4, Math.sin(a) * 11.4);
      c.stroke();
    }
    c.strokeStyle = '#efe2ff';
    c.lineWidth = 1.9;
    c.beginPath();
    c.arc(0, 0, 8.8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = primary;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -5.2);
    c.lineTo(0, 0);
    c.lineTo(4.2, 2.4);
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, 0, 1.3, 0, Math.PI * 2);
    c.fill();
  } else if (type === 'shrink') {
    c.strokeStyle = '#d4ffec';
    c.lineWidth = 2;
    c.stroke(
      new Path2D(
        'M-10.5 0 H-3.2 M-6.4 -3.6 L-2.8 0 L-6.4 3.6 M10.5 0 H3.2 M6.4 -3.6 L2.8 0 L6.4 3.6',
      ),
    );
    c.fillStyle = primary;
    c.beginPath();
    c.arc(0, 0, 1.6, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  icons.set(type, el);
  return el;
}
