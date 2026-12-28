import { AudioManager } from '../audio/AudioManager';
import { drawButton, drawKeyLegend, drawPanel, drawSceneTitle } from '../graphics/ui-kit';
import { GAME_HEIGHT, GAME_WIDTH } from '../utils/constants';

interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PauseButtons {
  resume: ButtonRect;
  quit: ButtonRect;
  sound: ButtonRect;
  music: ButtonRect;
}

const PAUSE_PANEL = { x: GAME_WIDTH / 2 - 178, y: GAME_HEIGHT / 2 - 152, w: 356, h: 304 };

function pointInRect(px: number, py: number, r: ButtonRect): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function getPauseButtons(): PauseButtons {
  const btnW = 264;
  const btnH = 48;
  const cx = GAME_WIDTH / 2 - btnW / 2;

  return {
    resume: { x: cx, y: PAUSE_PANEL.y + 102, w: btnW, h: btnH },
    quit: { x: cx, y: PAUSE_PANEL.y + 160, w: btnW, h: btnH },
    sound: { x: cx, y: PAUSE_PANEL.y + 220, w: 126, h: 40 },
    music: { x: cx + 138, y: PAUSE_PANEL.y + 220, w: 126, h: 40 },
  };
}

export function renderPauseOverlay(
  ctx: CanvasRenderingContext2D,
  selectedIndex: number,
  mousePos: { x: number; y: number },
): void {
  const buttons = getPauseButtons();
  const audio = AudioManager.getInstance();
  const soundEnabled = !audio.muted;
  const musicEnabled = audio.musicEnabled;

  // Cohesive deep twilight indigo dimming scrim (replaces mismatched teal wash)
  ctx.save();
  const scrim = ctx.createRadialGradient(
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2,
    80,
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2,
    480,
  );
  scrim.addColorStop(0, 'rgba(11, 10, 28, 0.56)');
  scrim.addColorStop(1, 'rgba(7, 7, 20, 0.78)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  drawPanel(ctx, PAUSE_PANEL, { eyebrow: 'SYSTEMS HOLD' });
  drawSceneTitle(ctx, {
    x: GAME_WIDTH / 2,
    y: PAUSE_PANEL.y + 56,
    title: 'Paused',
    width: 220,
  });

  drawButton(ctx, buttons.resume, {
    label: 'Resume Flight',
    hovered: pointInRect(mousePos.x, mousePos.y, buttons.resume),
    selected: selectedIndex === 0,
  });

  drawButton(ctx, buttons.quit, {
    label: 'End Flight',
    hovered: pointInRect(mousePos.x, mousePos.y, buttons.quit),
    selected: selectedIndex === 1,
  });

  drawButton(ctx, buttons.sound, {
    label: soundEnabled ? 'Sound On' : 'Sound Off',
    statusDot: soundEnabled ? 'on' : 'off',
    hovered: pointInRect(mousePos.x, mousePos.y, buttons.sound),
    selected: selectedIndex === 2,
    compact: true,
  });

  drawButton(ctx, buttons.music, {
    label: musicEnabled ? 'Music On' : 'Music Off',
    statusDot: musicEnabled ? 'on' : 'off',
    hovered: pointInRect(mousePos.x, mousePos.y, buttons.music),
    selected: selectedIndex === 3,
    compact: true,
  });

  drawKeyLegend(
    ctx,
    [
      { key: 'ESC', action: 'Resume' },
      { key: 'ENTER', action: 'Confirm' },
    ],
    GAME_WIDTH / 2,
    PAUSE_PANEL.y + PAUSE_PANEL.h - 19,
    'center',
  );
  ctx.restore();
}
