import type { RewardType } from '../utils/types';
const icons = new Map<RewardType, HTMLCanvasElement>();
export function rewardIcon(type: RewardType) {
  const cached = icons.get(type);
  if (cached) return cached;
  const el = document.createElement('canvas');
  el.width = el.height = 120;
  const c = el.getContext('2d')!;
  c.scale(3, 3);
  c.translate(20, 20);
  const colors = {
    multiplier: ['#ffde52', '#f07910'],
    slowmo: ['#ca9eff', '#8047e8'],
    shield: ['#6fe0ff', '#1773e1'],
    shrink: ['#67edaf', '#04a497'],
  };
  const [a, b] = colors[type],
    g = c.createLinearGradient(0, -16, 0, 16);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = '#16152b';
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const t = ((i + 0.5) * Math.PI) / 3;
    c.lineTo(Math.cos(t) * 18, Math.sin(t) * 18);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = g;
  c.lineWidth = 2;
  c.lineJoin = c.lineCap = 'round';
  c.stroke();
  c.fillStyle = c.strokeStyle = a;
  if (type === 'multiplier') {
    c.font = '700 16px "Space Grotesk"';
    c.textAlign = 'center';
    c.fillText('×2', 0, 5);
  }
  if (type === 'shield') c.fill(new Path2D('M0 -11L9 -7Q10 6 0 11 Q-10 6 -9 -7Z'));
  if (type === 'slowmo') c.stroke(new Path2D('M9 0A9 9 0 1 1 -9 0A9 9 0 1 1 9 0 M0 -5V0L4 2'));
  if (type === 'shrink') c.stroke(new Path2D('M-11 0H-2L-6 -5M-2 0L-6 5M11 0H2L6 -5M2 0L6 5'));
  icons.set(type, el);
  return el;
}
