type C = CanvasRenderingContext2D;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanelOptions {
  /** Optional tracked mono header label displayed next to the top amber telemetry bar. */
  eyebrow?: string;
  /** Chamfer cut size in logical px (auto-chosen from panel height when omitted). */
  chamfer?: number;
  /** Optional custom accent bar color. */
  accent?: string;
  /** Opacity multiplier for translucent HUD panels. */
  alpha?: number;
}

export interface ButtonTelemetry {
  label: string;
  /** 0..1 fill ratio */
  value: number;
  color: string;
}

export interface ButtonOptions {
  label: string;
  selected?: boolean;
  hovered?: boolean;
  compact?: boolean;
  subtitle?: string;
  /** Optional top-right mono badge (e.g. personal best score). */
  badge?: string;
  /** Optional glowing status LED indicator for toggles. */
  statusDot?: 'on' | 'off';
  /** Optional visual telemetry bars (e.g. Difficulty cards). */
  telemetry?: ButtonTelemetry[];
}

export const ink = '#fff6e4';
export const mutedInk = '#cfc6db';
export const amber = '#ffae4a';
export const amberLight = '#ffd994';
export const cyan = '#45f0ff';

/** Precision chamfered rectangle path (top-right and bottom-left aerospace bevels). */
export function chamferPath(c: C, r: Rect, cut: number): void {
  const { x, y, w, h } = r;
  const k = Math.max(0, Math.min(cut, w * 0.25, h * 0.25));
  if (k <= 0.5) {
    c.beginPath();
    c.roundRect(x, y, w, h, 4);
    return;
  }
  c.beginPath();
  c.moveTo(x + 3, y);
  c.lineTo(x + w - k, y);
  c.lineTo(x + w, y + k);
  c.lineTo(x + w, y + h - 3);
  c.quadraticCurveTo(x + w, y + h, x + w - 3, y + h);
  c.lineTo(x + k, y + h);
  c.lineTo(x, y + h - k);
  c.lineTo(x, y + 3);
  c.quadraticCurveTo(x, y, x + 3, y);
  c.closePath();
}

export function label(
  c: C,
  text: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  max = 800,
): void {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = size > 28 ? `400 ${size}px Anton` : `700 ${size}px "Space Grotesk"`;
  c.fillStyle = color;
  c.fillText(text, x, y, max);
  c.restore();
}

export function monoLabel(
  c: C,
  text: string,
  x: number,
  y: number,
  size = 10,
  color = '#d9cee6',
  align: CanvasTextAlign = 'left',
  tracking = '1.4px',
): void {
  c.save();
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = `500 ${size}px "IBM Plex Mono"`;
  c.letterSpacing = tracking;
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}

export function drawPanel(c: C, r: Rect, opts: PanelOptions = {}): void {
  const { eyebrow, accent = '#ffad49', alpha = 1 } = opts;
  const isLarge = r.h > 70;
  const cut = opts.chamfer ?? (isLarge ? 12 : r.h > 44 ? 7 : 5);

  c.save();
  c.globalAlpha *= alpha;

  // Deep atmospheric twilight drop shadow
  c.save();
  c.shadowColor = 'rgba(6, 5, 18, 0.62)';
  c.shadowBlur = isLarge ? 26 : 14;
  c.shadowOffsetY = isLarge ? 8 : 4;
  chamferPath(c, r, cut);
  const bg = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  bg.addColorStop(0, 'rgba(24, 23, 50, 0.93)');
  bg.addColorStop(0.5, 'rgba(15, 15, 34, 0.95)');
  bg.addColorStop(1, 'rgba(10, 10, 24, 0.97)');
  c.fillStyle = bg;
  c.fill();
  c.restore();

  // Subtle warm sunset upper-left sheen clipped inside panel
  c.save();
  chamferPath(c, r, cut);
  c.clip();
  const warmSheen = c.createRadialGradient(
    r.x + r.w * 0.16,
    r.y,
    4,
    r.x + r.w * 0.2,
    r.y,
    Math.max(r.w * 0.65, 110),
  );
  warmSheen.addColorStop(0, 'rgba(255, 190, 112, 0.09)');
  warmSheen.addColorStop(1, 'rgba(255, 190, 112, 0)');
  c.fillStyle = warmSheen;
  c.fillRect(r.x, r.y, r.w, r.h);

  // Subtle top specular hairline
  c.fillStyle = 'rgba(255, 242, 218, 0.12)';
  c.fillRect(r.x, r.y, r.w, 1.2);
  c.restore();

  // Directional glass rim stroke
  chamferPath(c, r, cut);
  const rim = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  rim.addColorStop(0, 'rgba(255, 234, 206, 0.34)');
  rim.addColorStop(0.45, 'rgba(255, 224, 196, 0.14)');
  rim.addColorStop(1, 'rgba(130, 150, 210, 0.14)');
  c.strokeStyle = rim;
  c.lineWidth = 1;
  c.stroke();

  if (isLarge) {
    // Precision corner registration brackets (aviation instrumentation detail)
    c.strokeStyle = 'rgba(255, 214, 158, 0.42)';
    c.lineWidth = 1.25;
    c.beginPath();
    // Top-left L
    c.moveTo(r.x + 8, r.y + 16);
    c.lineTo(r.x + 8, r.y + 8);
    c.lineTo(r.x + 16, r.y + 8);
    // Bottom-right L
    c.moveTo(r.x + r.w - 8, r.y + r.h - 16);
    c.lineTo(r.x + r.w - 8, r.y + r.h - 8);
    c.lineTo(r.x + r.w - 16, r.y + r.h - 8);
    c.stroke();

    // Luminous top accent bar + soft glow
    c.save();
    c.shadowColor = accent;
    c.shadowBlur = 10;
    c.fillStyle = accent;
    c.fillRect(r.x + 22, r.y - 0.5, 40, 2.6);
    c.restore();

    if (eyebrow) {
      monoLabel(c, eyebrow, r.x + 70, r.y + 13, 9.5, 'rgba(255, 218, 170, 0.76)', 'left', '1.6px');
      const ruleGrad = c.createLinearGradient(r.x + 22, 0, r.x + r.w - 22, 0);
      ruleGrad.addColorStop(0, 'rgba(255, 206, 148, 0.24)');
      ruleGrad.addColorStop(0.55, 'rgba(255, 224, 186, 0.08)');
      ruleGrad.addColorStop(1, 'rgba(255, 224, 186, 0)');
      c.fillStyle = ruleGrad;
      c.fillRect(r.x + 22, r.y + 24, r.w - 44, 0.9);
    }
  }

  c.restore();
}

export function drawSceneTitle(
  c: C,
  {
    title,
    x,
    y,
    width = 500,
    eyebrow,
  }: { title: string; x: number; y: number; width?: number; eyebrow?: string },
): void {
  c.save();
  if (eyebrow) {
    monoLabel(c, eyebrow, x, y - 28, 10, '#ffc886', 'center', '2.2px');
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(x, y);
  c.transform(1, 0, -0.12, 1, 0, 0);
  c.font = '400 38px Anton';

  // Crisp twilight depth shadow
  c.shadowColor = 'rgba(10, 8, 28, 0.75)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 4;

  const grad = c.createLinearGradient(0, -18, 0, 20);
  grad.addColorStop(0, '#fffdf4');
  grad.addColorStop(0.68, '#ffefd1');
  grad.addColorStop(1, '#ffd08e');
  c.fillStyle = grad;
  c.fillText(title.toUpperCase(), 0, 0, width);
  c.restore();

  // Precision hairline underline
  c.save();
  const ruleW = Math.min(width * 0.56, 190);
  const rule = c.createLinearGradient(x - ruleW / 2, y, x + ruleW / 2, y);
  rule.addColorStop(0, 'rgba(255, 180, 92, 0)');
  rule.addColorStop(0.5, 'rgba(255, 190, 108, 0.65)');
  rule.addColorStop(1, 'rgba(255, 180, 92, 0)');
  c.fillStyle = rule;
  c.fillRect(x - ruleW / 2, y + 22, ruleW, 1.3);
  c.restore();
}

export function drawButton(c: C, r: Rect, o: ButtonOptions): void {
  c.save();
  const selected = Boolean(o.selected);
  const hovered = Boolean(o.hovered);
  const active = selected;
  const cut = r.h >= 68 ? 9 : 6;

  // Outer warm bloom when active
  if (active) {
    c.save();
    c.shadowColor = 'rgba(255, 162, 62, 0.42)';
    c.shadowBlur = 18;
    c.shadowOffsetY = 3;
    chamferPath(c, r, cut);
    const fill = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    fill.addColorStop(0, '#ffc76c');
    fill.addColorStop(0.55, '#ffa242');
    fill.addColorStop(1, '#e87f30');
    c.fillStyle = fill;
    c.fill();
    c.restore();

    // Specular top sheen inside active button
    c.save();
    chamferPath(c, r, cut);
    c.clip();
    c.fillStyle = 'rgba(255, 252, 236, 0.34)';
    c.fillRect(r.x, r.y, r.w, 1.8);
    c.restore();

    chamferPath(c, r, cut);
    c.strokeStyle = '#ffe5aa';
    c.lineWidth = 1.25;
    c.stroke();
  } else {
    chamferPath(c, r, cut);
    const fill = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    if (hovered) {
      fill.addColorStop(0, 'rgba(46, 42, 82, 0.94)');
      fill.addColorStop(1, 'rgba(25, 23, 50, 0.96)');
    } else {
      fill.addColorStop(0, 'rgba(32, 30, 62, 0.88)');
      fill.addColorStop(1, 'rgba(18, 17, 38, 0.94)');
    }
    c.fillStyle = fill;
    c.fill();

    // Subtle top bevel sheen
    c.save();
    chamferPath(c, r, cut);
    c.clip();
    c.fillStyle = hovered ? 'rgba(255, 218, 166, 0.16)' : 'rgba(255, 255, 255, 0.06)';
    c.fillRect(r.x, r.y, r.w, 1.2);
    if (hovered) {
      c.fillStyle = '#ffae4a';
      c.fillRect(r.x, r.y + 4, 3, r.h - 8);
    }
    c.restore();

    chamferPath(c, r, cut);
    c.strokeStyle = hovered ? 'rgba(255, 198, 122, 0.65)' : 'rgba(255, 236, 212, 0.2)';
    c.lineWidth = 1;
    c.stroke();
  }

  const textColor = active ? '#181124' : ink;
  const subColor = active ? '#4a241b' : '#b8b0cc';
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;

  // Card layout with telemetry bars (Difficulty cards)
  if (o.telemetry && o.telemetry.length > 0) {
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = '700 18px "Space Grotesk"';
    c.fillStyle = textColor;
    c.fillText(o.label, r.x + 14, r.y + 21, r.w - 94);

    if (o.badge) {
      monoLabel(
        c,
        o.badge,
        r.x + r.w - 14,
        r.y + 20,
        9.5,
        active ? '#53261a' : '#ffcb7d',
        'right',
        '0.8px',
      );
    }

    if (o.subtitle) {
      c.font = '700 11.5px "Space Grotesk"';
      c.fillStyle = subColor;
      c.fillText(o.subtitle, r.x + 14, r.y + 40, r.w - 28);
    }

    // Telemetry bars row at bottom of card
    const barGap = 10;
    const usableW = r.w - 28;
    const colW = (usableW - barGap * (o.telemetry.length - 1)) / o.telemetry.length;
    const barY = r.y + r.h - 14;
    o.telemetry.forEach((metric, idx) => {
      const bx = r.x + 14 + idx * (colW + barGap);
      monoLabel(
        c,
        metric.label,
        bx,
        barY - 9,
        8.5,
        active ? 'rgba(38, 19, 18, 0.78)' : 'rgba(205, 198, 224, 0.68)',
        'left',
        '0.8px',
      );
      // Track
      c.fillStyle = active ? 'rgba(24, 15, 22, 0.24)' : 'rgba(255, 255, 255, 0.1)';
      c.beginPath();
      c.roundRect(bx, barY - 2, colW, 4, 2);
      c.fill();
      // Fill
      c.fillStyle = active ? '#201428' : metric.color;
      c.beginPath();
      c.roundRect(bx, barY - 2, Math.max(4, colW * Math.min(1, Math.max(0, metric.value))), 4, 2);
      c.fill();
    });
    c.restore();
    return;
  }

  // Standard button layout
  const dotOffset = o.statusDot ? 8 : 0;
  const fontSize = o.compact ? 14 : o.subtitle ? 19 : 16;
  label(
    c,
    o.label,
    cx + dotOffset,
    cy - (o.subtitle ? 9 : 0),
    fontSize,
    textColor,
    r.w - 24 - dotOffset * 2,
  );
  if (o.subtitle) {
    label(c, o.subtitle, cx, cy + 13, 12, subColor, r.w - 20);
  }

  // Status LED pip for toggles (Sound / Music)
  if (o.statusDot) {
    const dx = r.x + 16;
    const dy = cy;
    const isOn = o.statusDot === 'on';
    c.save();
    if (isOn) {
      c.shadowColor = active ? '#181124' : '#45f0ff';
      c.shadowBlur = 7;
    }
    c.fillStyle = active ? (isOn ? '#1a1226' : 'rgba(24, 17, 36, 0.35)') : isOn ? '#4ef2de' : '#65607c';
    c.beginPath();
    c.arc(dx, dy, 3.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Subtle active chevron indicator on standard primary buttons
  if (active && !o.compact && !o.statusDot && r.w >= 150) {
    c.save();
    c.strokeStyle = 'rgba(24, 17, 36, 0.55)';
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(r.x + 15, cy - 4);
    c.lineTo(r.x + 19, cy);
    c.lineTo(r.x + 15, cy + 4);
    c.stroke();
    c.restore();
  }

  c.restore();
}

export interface KeyHintItem {
  key: string;
  action: string;
}

/** Draw crisp dark-glass keyboard keycap hints (e.g. [SPACE] Start). */
export function drawKeyLegend(
  c: C,
  items: readonly KeyHintItem[],
  x: number,
  y: number,
  align: 'left' | 'center' = 'left',
): void {
  c.save();
  c.font = '500 9.5px "IBM Plex Mono"';

  // Pre-measure total width for centered alignment
  const gap = 16;
  const innerGap = 7;
  const padX = 7;
  const measured = items.map((item) => {
    const keyW = Math.max(20, c.measureText(item.key).width + padX * 2);
    const actW = c.measureText(item.action).width;
    return { ...item, keyW, actW, total: keyW + innerGap + actW };
  });
  const totalW = measured.reduce((sum, m, i) => sum + m.total + (i > 0 ? gap : 0), 0);

  let cursorX = align === 'center' ? x - totalW / 2 : x;

  for (const m of measured) {
    const ky = y - 9.5;
    // Keycap pill
    c.fillStyle = 'rgba(18, 17, 38, 0.85)';
    c.beginPath();
    c.roundRect(cursorX, ky, m.keyW, 19, 3.5);
    c.fill();
    c.strokeStyle = 'rgba(255, 226, 188, 0.32)';
    c.lineWidth = 0.9;
    c.stroke();

    // Key text
    c.fillStyle = '#ffe5b8';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(m.key, cursorX + m.keyW / 2, y + 0.5);

    // Action caption
    c.fillStyle = 'rgba(232, 224, 242, 0.82)';
    c.textAlign = 'left';
    c.fillText(m.action, cursorX + m.keyW + innerGap, y + 0.5);

    cursorX += m.total + gap;
  }
  c.restore();
}

export function drawLoadingSplash(c: C): void {
  c.save();
  const bg = c.createLinearGradient(0, 0, 0, 450);
  bg.addColorStop(0, '#101233');
  bg.addColorStop(0.65, '#251b4d');
  bg.addColorStop(1, '#121028');
  c.fillStyle = bg;
  c.fillRect(0, 0, 800, 450);
  monoLabel(c, 'HARBOR FLIGHT SYSTEM', 400, 200, 10, '#ffc57a', 'center', '2.4px');
  label(c, 'Preparing flight deck…', 400, 228, 22, ink);
  c.restore();
}

export function drawStartupErrorSplash(c: C, o: { errorMessage: string; retryHovered?: boolean }): Rect {
  drawLoadingSplash(c);
  drawPanel(c, { x: 160, y: 132, w: 480, h: 186 }, { eyebrow: 'BOOT FAULT', accent: '#ff5c72' });
  label(c, 'Couldn’t start the game', 400, 180, 24);
  label(c, o.errorMessage, 400, 218, 13.5, mutedInk, 430);
  const r = { x: 320, y: 252, w: 160, h: 42 };
  drawButton(c, r, { label: 'Retry', selected: Boolean(o.retryHovered), hovered: o.retryHovered });
  return r;
}
