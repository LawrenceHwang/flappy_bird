import { rewardIcon } from '../graphics/assets';
import { drawPanel, label } from '../graphics/ui-kit';
import type { ActiveReward, GameMode } from '../utils/types';
import { GAME_WIDTH } from '../utils/constants';

export interface HUDState {
  score: number;
  mode: GameMode;
  timer?: number;
  level?: number;
  activeRewards: ActiveReward[];
  paused: boolean;
  scoreMultiplier: number;
}

const TOTAL_LEVELS = 20;
const SCORE_POP_DURATION = 0.15;

export class HUD {
  private lastScore = 0;
  private scorePopTimer = 0;

  render(ctx: CanvasRenderingContext2D, state: HUDState): void {
    if (state.score !== this.lastScore) {
      this.scorePopTimer = SCORE_POP_DURATION;
      this.lastScore = state.score;
    }

    if (this.scorePopTimer > 0) {
      this.scorePopTimer = Math.max(0, this.scorePopTimer - 1 / 60);
    }

    ctx.save();
    const size = 42 + (9 * this.scorePopTimer) / SCORE_POP_DURATION;
    ctx.font = '400 ' + size + 'px Anton';
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#17132b';
    ctx.strokeText(String(state.score), 400, 37);
    ctx.fillStyle = '#fff';
    ctx.fillText(String(state.score), 400, 36);
    if (state.scoreMultiplier > 1) label(ctx, '×' + state.scoreMultiplier, 400, 75, 21);
    if (state.mode === 'story') {
      drawPanel(ctx, { x: 16, y: 15, w: 112, h: 32 });
      label(ctx, 'Level  ' + state.level + ' / ' + TOTAL_LEVELS, 72, 31, 17);
      const t = Math.ceil(state.timer ?? 0);
      drawPanel(ctx, { x: 628, y: 15, w: 90, h: 32 });
      label(
        ctx,
        Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'),
        673,
        31,
        19,
        t < 10 ? '#ff8b5e' : undefined,
      );
    }
    drawPanel(ctx, { x: GAME_WIDTH - 57, y: 14, w: 36, h: 36 });
    ctx.fillStyle = '#fff3dc';
    for (const x of [754, 763]) ctx.fillRect(x, 24, 5, 16);
    state.activeRewards.forEach((reward, i) => {
      const x = 16 + 80 * i;
      drawPanel(ctx, { x, y: 64, w: 69, h: 30 });
      ctx.drawImage(rewardIcon(reward.type), x, 64, 30, 30);
      label(
        ctx,
        reward.remaining === Infinity ? 'ON' : Math.ceil(reward.remaining) + 's',
        x + 48,
        79,
        13,
      );
    });
    ctx.restore();
  }
}
