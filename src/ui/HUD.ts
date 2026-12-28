import { REWARD_META, rewardIcon } from '../graphics/assets';
import { chamferPath, drawPanel, monoLabel } from '../graphics/ui-kit';
import { GAME_WIDTH, STORY_LEVEL_DURATION } from '../utils/constants';
import type { ActiveReward, GameMode } from '../utils/types';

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
const SCORE_POP_DURATION = 0.16;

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

    // Top-center primary score numeral — clean luminous ivory with soft atmospheric depth
    const pop = this.scorePopTimer / SCORE_POP_DURATION;
    const size = 44 + 10 * pop * pop;
    ctx.save();
    ctx.font = `400 ${size}px Anton`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(9, 8, 24, 0.72)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = 'rgba(16, 13, 34, 0.82)';
    ctx.strokeText(String(state.score), 400, 36);

    const scoreGrad = ctx.createLinearGradient(0, 14, 0, 56);
    scoreGrad.addColorStop(0, '#fffef7');
    scoreGrad.addColorStop(0.72, '#fff4dc');
    scoreGrad.addColorStop(1, pop > 0.2 ? '#ffce72' : '#ffe6bc');
    ctx.fillStyle = scoreGrad;
    ctx.fillText(String(state.score), 400, 35.5);
    ctx.restore();

    // Active score multiplier ribbon directly under score
    if (state.scoreMultiplier > 1) {
      ctx.save();
      const badge = { x: 376, y: 62, w: 48, h: 20 };
      chamferPath(ctx, badge, 4);
      ctx.fillStyle = 'rgba(255, 178, 66, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#ffd26a';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 13px "Space Grotesk"';
      ctx.fillStyle = '#ffe59c';
      ctx.fillText(`×${state.scoreMultiplier}`, 400, 72.5);
      ctx.restore();
    }

    // Story mode telemetry pills (Stage + Timer with live progress bar)
    if (state.mode === 'story') {
      const stageRect = { x: 16, y: 14, w: 122, h: 34 };
      drawPanel(ctx, stageRect, { chamfer: 6, alpha: 0.92 });
      monoLabel(ctx, 'STAGE', stageRect.x + 12, stageRect.y + 17.5, 9, 'rgba(255, 214, 158, 0.75)', 'left', '1.3px');
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = '700 15.5px "Space Grotesk"';
      ctx.fillStyle = '#fff6e4';
      const lvlStr = String(state.level ?? 1).padStart(2, '0');
      ctx.fillText(`${lvlStr} / ${TOTAL_LEVELS}`, stageRect.x + stageRect.w - 11, stageRect.y + 17.5);

      const remaining = Math.max(0, state.timer ?? 0);
      const t = Math.ceil(remaining);
      const urgent = t <= 8;
      const timerRect = { x: 632, y: 14, w: 98, h: 34 };
      drawPanel(ctx, timerRect, { chamfer: 6, alpha: 0.92 });

      // Live depleting level progress bar along bottom inside timer pill
      const progress = Math.min(1, Math.max(0, remaining / STORY_LEVEL_DURATION));
      const barX = timerRect.x + 10;
      const barY = timerRect.y + timerRect.h - 5.5;
      const barW = timerRect.w - 20;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(barX, barY, barW, 2.2);
      ctx.fillStyle = urgent ? '#ff6f61' : '#ffb352';
      ctx.fillRect(barX, barY, barW * progress, 2.2);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 16px "Space Grotesk"';
      ctx.fillStyle = urgent ? '#ff9478' : '#fff6e4';
      ctx.fillText(
        `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`,
        timerRect.x + timerRect.w / 2,
        timerRect.y + 15.5,
      );
    }

    // Pause button (top right) — keeps exact clickable hit zone at x=738..784
    const pauseRect = { x: GAME_WIDTH - 56, y: 14, w: 36, h: 34 };
    drawPanel(ctx, pauseRect, { chamfer: 6, alpha: 0.92 });
    ctx.fillStyle = '#fff5e0';
    ctx.beginPath();
    ctx.roundRect(pauseRect.x + 11.5, pauseRect.y + 10, 4.2, 14, 1.2);
    ctx.roundRect(pauseRect.x + 20.3, pauseRect.y + 10, 4.2, 14, 1.2);
    ctx.fill();

    // Active power-up telemetry badges with live duration gauge
    state.activeRewards.forEach((reward, i) => {
      const meta = REWARD_META[reward.type];
      const rx = 16 + 88 * i;
      const ry = 60;
      const pill = { x: rx, y: ry, w: 80, h: 32 };
      drawPanel(ctx, pill, { chamfer: 6, alpha: 0.92 });

      // Color-coded rim highlight
      ctx.save();
      chamferPath(ctx, pill, 6);
      ctx.strokeStyle = meta.primary + '77';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.drawImage(rewardIcon(reward.type), rx + 4, ry + 3, 25, 25);

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = '700 12.5px "Space Grotesk"';
      ctx.fillStyle = '#fff7e8';
      ctx.fillText(
        reward.remaining === Infinity ? 'ON' : `${Math.ceil(reward.remaining)}s`,
        rx + pill.w - 9,
        ry + 14.5,
      );

      // Live duration gauge bar
      const ratio =
        reward.remaining === Infinity || reward.duration === Infinity
          ? 1
          : Math.min(1, Math.max(0, reward.remaining / reward.duration));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(rx + 33, ry + pill.h - 6.5, 38, 2.2);
      ctx.fillStyle = meta.primary;
      ctx.fillRect(rx + 33, ry + pill.h - 6.5, 38 * ratio, 2.2);
    });

    ctx.restore();
  }
}
