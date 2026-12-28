type C = CanvasRenderingContext2D;
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const ink = '#fff5df';
export function label(
  c: C,
  text: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  max = 800,
) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = size > 28 ? '400 ' + size + 'px Anton' : '700 ' + size + 'px "Space Grotesk"';
  c.fillStyle = color;
  c.fillText(text, x, y, max);
  c.restore();
}
function box(c: C, r: Rect, fill: string | CanvasGradient, radius: number) {
  c.beginPath();
  c.roundRect(r.x, r.y, r.w, r.h, radius);
  c.fillStyle = fill;
  c.fill();
}
export function drawPanel(c: C, r: Rect) {
  c.save();
  c.shadowColor = '#0a071c55';
  c.shadowBlur = 14;
  box(c, r, '#100f23f5', 6);
  c.strokeStyle = '#ffe8d13d';
  c.lineWidth = 1;
  c.stroke();
  if (r.h > 75) {
    c.fillStyle = '#ffab49';
    c.fillRect(r.x + 22, r.y, 34, 2);
  }
  c.restore();
}
export function drawSceneTitle(
  c: C,
  { title, x, y, width = 500 }: { title: string; x: number; y: number; width?: number },
) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(x, y);
  c.transform(1, 0, -0.13, 1, 0, 0);
  c.font = '400 36px Anton';
  c.fillStyle = ink;
  c.shadowColor = '#160d29aa';
  c.shadowBlur = 16;
  c.fillText(title.toUpperCase(), 0, 0, width);
  c.restore();
}
export function drawButton(
  c: C,
  r: Rect,
  o: {
    label: string;

    selected?: boolean;
    hovered?: boolean;
    compact?: boolean;
    subtitle?: string;
  },
) {
  c.save();
  const active = o.selected || o.hovered,
    color = active ? '#151326' : ink;
  box(c, r, active ? '#ffad4c' : '#231f39', 4);
  c.strokeStyle = active ? '#ffcd80' : '#ffffff38';
  c.lineWidth = 1;
  c.stroke();
  const x = r.x + r.w / 2,
    y = r.y + r.h / 2;
  label(
    c,
    o.label,
    x,
    y - (o.subtitle ? 10 : 0),
    o.compact ? 15 : o.subtitle ? 21 : 17,
    color,
    r.w - 20,
  );
  if (o.subtitle) label(c, o.subtitle, x, y + 14, 13, active ? '#482322' : '#c5bfd2', r.w - 18);
  c.restore();
}
export function drawLoadingSplash(c: C) {
  c.fillStyle = '#121127';
  c.fillRect(0, 0, 800, 450);
  label(c, 'Loading…', 400, 225, 24);
}
export function drawStartupErrorSplash(c: C, o: { errorMessage: string; retryHovered?: boolean }) {
  drawLoadingSplash(c);
  drawPanel(c, { x: 160, y: 138, w: 480, h: 174 });
  label(c, 'Couldn’t start the game', 400, 177, 25);
  label(c, o.errorMessage, 400, 215, 14, ink, 440);
  const r = { x: 320, y: 245, w: 160, h: 42 };
  drawButton(c, r, { label: 'Retry', hovered: o.retryHovered });
  return r;
}
