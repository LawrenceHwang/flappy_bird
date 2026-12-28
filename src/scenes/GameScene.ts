import { AudioManager } from '../audio/AudioManager';
import { approachExp, ellipseIntersectsAABB } from '../engine/Physics';
import { Background } from '../entities/Background';
import { Bird, type BirdCollider, type DeathCause } from '../entities/Bird';
import { ParticleEmitter } from '../entities/Particles';
import type { Pipe } from '../entities/Pipe';
import { PipeManager } from '../entities/PipeManager';
import { RewardManager } from '../entities/RewardManager';
import { COLORS } from '../utils/colors';
import {
  AUTO_FLAP_ON_START,
  BIRD_X,
  DEAD_INPUT_LOCKOUT,
  DEATH_MAX_DURATION,
  DEATH_MIN_DURATION,
  DEATH_PARTICLE_COUNT,
  FLAP_PARTICLE_COUNT,
  FLASH_DECAY_RATE,
  GAME_HEIGHT,
  GAME_WIDTH,
  GROUND_HEIGHT,
  HIT_STOP_DURATION,
  MULTIPLIER_DURATION,
  RESUME_COUNTDOWN_DURATION,
  REWARD_PARTICLE_COUNT,
  SCORE_MULTIPLIER_2X,
  SCORE_MULTIPLIER_3X,
  SHAKE_DEATH_INTENSITY,
  SHAKE_DURATION,
  SHAKE_SHIELD_INTENSITY,
  SHIELD_DURATION,
  SHIELD_GRACE_DURATION,
  SHIELD_HIT_STOP_DURATION,
  SHRINK_DURATION,
  SHRINK_EASE_RATE,
  SHRINK_FACTOR,
  SLOWMO_DURATION,
  SLOWMO_EASE_RATE,
  SLOWMO_FACTOR,
  START_COUNTDOWN_DURATION,
} from '../utils/constants';
import type {
  ActiveReward,
  BirdSkin,
  DifficultyParams,
  GameMode,
  InputAction,
  LevelConfig,
  RewardType,
  Scene,
} from '../utils/types';
import { drawPanel } from '../graphics/ui-kit';
import { HUD } from '../ui/HUD';
import { getPauseButtons, renderPauseOverlay } from './PauseScene';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

type GameState = 'ready' | 'countdown' | 'playing' | 'dying' | 'dead';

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

function rewardDuration(type: RewardType): number {
  switch (type) {
    case 'multiplier':
      return MULTIPLIER_DURATION;
    case 'shield':
      return SHIELD_DURATION;
    case 'slowmo':
      return SLOWMO_DURATION;
    case 'shrink':
      return SHRINK_DURATION;
  }
}

/* ------------------------------------------------------------------ */
/*  GameScene                                                          */
/* ------------------------------------------------------------------ */

/**
 * Core gameplay scene — manages the bird, pipes, rewards, particles,
 * collision detection, scoring, and the HUD overlay.
 *
 * Works in both Story and Infinite modes, configured via constructor
 * parameters.
 */
export class GameScene implements Scene {
  private readonly mode: GameMode;
  private readonly difficulty: DifficultyParams;
  private readonly onGameOver: (score: number) => void;
  private readonly onLevelComplete?: (level: number, score: number) => void;
  private readonly levelConfig?: LevelConfig;
  private readonly birdSkin: BirdSkin;

  // Entities
  private bird!: Bird;
  private pipeManager!: PipeManager;
  private background!: Background;
  private particles!: ParticleEmitter;
  private rewardManager: RewardManager | null = null;
  private hud: HUD = new HUD();

  // State
  private state: GameState = 'ready';
  private paused = false;
  private score = 0;
  private timer = 0;
  private deathTimer = 0;
  private gameTime = 0;
  private countdownRemaining = 0;
  private ended = false;
  private hasStartedOnce = false;
  private deadTime = 0;
  private hitStop = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private flashAlpha = 0;
  private invulnerable = 0;
  private speedMult = 1;
  private reducedMotion = false;

  // Rewards
  private activeRewards: ActiveReward[] = [];
  private scoreMultiplier = 1;
  private scaleFactor = 1;

  // Sky colours (may differ per level)
  private skyTop: string;
  private skyBottom: string;

  // Pause menu navigation
  private pauseSelectedIndex = 0;

  // Mouse tracking
  private mouseX = -1;
  private mouseY = -1;
  private canvas: HTMLCanvasElement | null = null;

  // Bound listeners
  private onMouseMove: ((e: MouseEvent) => void) | null = null;
  private onMouseDown: ((e: MouseEvent) => void) | null = null;
  private onTouchStart: ((e: TouchEvent) => void) | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onVisibilityChange: (() => void) | null = null;
  private onWindowBlur: (() => void) | null = null;

  constructor(
    mode: GameMode,
    difficulty: DifficultyParams,
    onGameOver: (score: number) => void,
    onLevelComplete?: (level: number, score: number) => void,
    levelConfig?: LevelConfig,
    birdSkin: BirdSkin = 'default',
  ) {
    this.mode = mode;
    this.difficulty = difficulty;
    this.onGameOver = onGameOver;
    this.onLevelComplete = onLevelComplete;
    this.levelConfig = levelConfig;
    this.birdSkin = birdSkin;

    this.skyTop = levelConfig?.skyTopColor ?? COLORS.sky.topDefault;
    this.skyBottom = levelConfig?.skyBottomColor ?? COLORS.sky.bottomDefault;
  }

  /* ================================================================ */
  /*  Lifecycle                                                        */
  /* ================================================================ */

  /** Initialise entities and register input listeners. */
  enter(): void {
    this.bird = new Bird(this.birdSkin);
    this.bird.x = BIRD_X;
    this.bird.setHoverBase((GAME_HEIGHT - GROUND_HEIGHT) / 2);
    this.pipeManager = new PipeManager();
    this.pipeManager.setPipeSpacing(this.difficulty.pipeSpacing);
    this.pipeManager.setInitialSpawnProgress(this.difficulty.initialSpawnProgress);
    this.pipeManager.setReferenceSpeed(this.difficulty.scrollSpeed);
    this.background = new Background();
    this.particles = new ParticleEmitter();

    if (this.mode === 'infinite') {
      this.rewardManager = new RewardManager();
    }

    this.state = 'ready';
    this.paused = false;
    this.score = 0;
    this.timer = this.levelConfig?.duration ?? 0;
    this.activeRewards = [];
    this.scoreMultiplier = 1;
    this.scaleFactor = 1;
    this.deathTimer = 0;
    this.gameTime = 0;
    this.countdownRemaining = 0;
    this.ended = false;
    this.hasStartedOnce = false;
    this.deadTime = 0;
    this.hitStop = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.invulnerable = 0;
    this.speedMult = 1;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.pauseSelectedIndex = 0;
    this.hud = new HUD();

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    this.registerListeners();
  }

  /** Clean up input listeners. */
  exit(): void {
    this.unregisterListeners();
  }

  /* ================================================================ */
  /*  Input                                                            */
  /* ================================================================ */

  /** Handle abstract game input actions. */
  handleInput(action: InputAction): void {
    // Pause menu input
    if (this.paused) {
      this.handlePauseInput(action);
      return;
    }

    switch (action) {
      case 'flap':
        this.handleFlap();
        break;
      case 'pause':
        this.autoPause();
        break;
      case 'confirm':
        if (this.state === 'ready') {
          this.startCountdown();
        } else if (this.state === 'dead' && this.deadTime >= DEAD_INPUT_LOCKOUT) {
          this.finishRun();
        }
        break;
    }
  }

  /* ================================================================ */
  /*  Update                                                           */
  /* ================================================================ */

  /** Advance one simulation frame. */
  update(dt: number): void {
    if (this.paused) return;
    this.tickEffects(dt);

    if (this.state === 'ready') {
      this.bird.idle(dt);
      return;
    }

    if (this.state === 'countdown') {
      if (!this.hasStartedOnce) this.bird.idle(dt);
      const count = Math.ceil(this.countdownRemaining);
      this.countdownRemaining -= dt;
      if (this.countdownRemaining > 0 && Math.ceil(this.countdownRemaining) < count)
        AudioManager.getInstance().playCount();
      if (this.countdownRemaining <= 0) {
        this.countdownRemaining = 0;
        this.state = 'playing';
        AudioManager.getInstance().launch(this.hasReward('slowmo'));
        if (!this.hasStartedOnce) {
          this.hasStartedOnce = true;
          if (AUTO_FLAP_ON_START) this.flapBird();
        }
      }
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    if (this.state === 'dying') {
      this.deathTimer += dt;
      this.bird.update(dt, this.difficulty.gravityMultiplier);
      this.particles.update(dt);
      const settled = this.bird.isGrounded && this.deathTimer >= DEATH_MIN_DURATION;
      if (settled || this.deathTimer >= DEATH_MAX_DURATION) {
        this.state = 'dead';
        AudioManager.getInstance().setMix('result');
        this.deadTime = 0;
      }
      return;
    }

    if (this.state === 'dead') {
      this.deadTime += dt;
      this.particles.update(dt);
      return;
    }

    // ── playing ──
    this.gameTime += dt;

    const targetSpeedMult = this.hasReward('slowmo') ? SLOWMO_FACTOR : 1;
    this.speedMult = approachExp(this.speedMult, targetSpeedMult, SLOWMO_EASE_RATE, dt);
    const effectiveSpeed = this.difficulty.scrollSpeed * this.speedMult;

    this.bird.update(dt, this.difficulty.gravityMultiplier);

    const pipeCountBefore = this.pipeManager.getActivePipes().length;
    this.pipeManager.update(
      dt,
      effectiveSpeed,
      this.gameTime,
      this.difficulty.pipeGap,
      this.difficulty.movingPipes,
      this.difficulty.pipeOscillationSpeed,
      this.difficulty.pipeOscillationRange,
    );

    const pipes = this.pipeManager.getActivePipes();
    const nearby = pipes.find((p) => p.x + p.width / 2 > this.bird.centerX - 42);
    this.bird.approachGate(
      dt,
      nearby ? nearby.x + nearby.width / 2 - this.bird.centerX : Infinity,
      effectiveSpeed,
    );
    if (this.rewardManager && pipes.length > pipeCountBefore) {
      const newest = pipes[pipes.length - 1];
      this.rewardManager.trySpawn(newest.x, newest.gapY, newest.gapSize);
    }

    this.background.update(dt, effectiveSpeed);
    this.particles.update(dt);

    this.updateScale(dt, pipes);
    this.updateInvulnerability(dt);

    const collider = this.bird.getCollider(this.scaleFactor);
    if (this.invulnerable <= 0 && this.collidesWithPipe(collider, pipes)) {
      if (this.hasReward('shield')) {
        this.breakShield();
      } else {
        this.die('pipe');
        return;
      }
    }

    // Score when the bird's center passes the pipe's center (classic timing).
    let passedCount = 0;
    for (const pipe of pipes) {
      if (pipe.passedAt === null && pipe.x + pipe.width / 2 < this.bird.centerX) {
        pipe.passedAt = this.gameTime;
        this.bird.crossGate(Math.abs(this.bird.centerY - pipe.gapY) < pipe.gapSize * 0.1);
        passedCount++;
      }
    }
    if (passedCount > 0) {
      this.score += passedCount * this.scoreMultiplier;
      AudioManager.getInstance().playScore();
    }

    // Bottom edge fails; the top edge is intentionally safe.
    if (collider.cy + collider.ry >= GAME_HEIGHT - GROUND_HEIGHT) {
      this.die('ground');
      return;
    }

    if (this.mode === 'story' && this.levelConfig) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.finishLevel();
        return;
      }
    }

    if (this.rewardManager) {
      this.rewardManager.update(dt, effectiveSpeed);
      const collected = this.rewardManager.checkCollision(this.bird.getHitbox(this.scaleFactor));
      if (collected) {
        this.activateReward(collected);
        AudioManager.getInstance().playReward(collected);
        this.particles.emit(
          this.bird.centerX,
          this.bird.centerY,
          REWARD_PARTICLE_COUNT,
          COLORS.particles.reward,
        );
      }
    }

    this.tickRewardTimers(dt);
  }

  /* ================================================================ */
  /*  Render                                                           */
  /* ================================================================ */

  /** Draw the entire game frame. */
  render(ctx: CanvasRenderingContext2D): void {
    const shaking = this.shakeTime > 0 && this.shakeIntensity > 0;
    if (shaking) {
      const falloff = this.shakeTime / SHAKE_DURATION;
      const mag = this.shakeIntensity * falloff * falloff;
      ctx.save();
      ctx.fillStyle = this.skyBottom; // hide edge gaps revealed by translation
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    // Background sky
    this.background.render(ctx, this.skyTop, this.skyBottom);

    // Pipes
    this.pipeManager.render(ctx, {
      time: this.gameTime,
      birdX: this.bird.centerX,
      birdY: this.bird.centerY,
      reducedMotion: this.reducedMotion,
    });

    // Rewards
    this.rewardManager?.render(ctx);

    // Bird (with shield glow if active)
    if (this.hasReward('shield')) {
      this.renderShieldGlow(ctx);
    }
    this.bird.render(ctx, this.scaleFactor, this.reducedMotion);

    // Particles
    this.particles.render(ctx);

    if (shaking) ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // HUD
    if (!this.isOverlayActive()) {
      this.renderHUD(ctx);
    }

    // Overlay states
    if (this.state === 'ready') {
      this.renderReadyOverlay(ctx);
    } else if (this.state === 'countdown') {
      this.renderCountdownOverlay(ctx);
    } else if (this.state === 'dead') {
      this.renderDeadOverlay(ctx);
    }

    // Pause overlay (drawn last so it sits on top)
    if (this.paused) {
      renderPauseOverlay(ctx, this.pauseSelectedIndex, {
        x: this.mouseX,
        y: this.mouseY,
      });
    }
  }

  /* ================================================================ */
  /*  Private — input                                                  */
  /* ================================================================ */

  private handleFlap(): void {
    switch (this.state) {
      case 'ready':
        this.startCountdown();
        break;
      case 'countdown':
        break;
      case 'playing':
        this.flapBird();
        break;
      case 'dead':
        if (this.deadTime >= DEAD_INPUT_LOCKOUT) this.finishRun();
        break;
    }
  }

  private flapBird(): void {
    this.bird.flap();
    this.particles.emit(
      this.bird.centerX - 6,
      this.bird.centerY + 4,
      FLAP_PARTICLE_COUNT,
      COLORS.particles.flap,
      {
        direction: Math.PI * 0.75,
        speedMin: 1,
        speedMax: 2.5,
      },
    );
    AudioManager.getInstance().playFlap();
  }

  private handlePauseInput(action: InputAction): void {
    if (action === 'pause') {
      this.resume();
      return;
    }

    if (action === 'confirm' || action === 'flap') {
      this.activatePauseButton(this.pauseSelectedIndex);
    }
  }
  private pauseButtonAt(x: number, y: number): number {
    const { resume, quit, sound, music } = getPauseButtons();
    return [resume, quit, sound, music].findIndex((r) => pointInRect(x, y, r));
  }

  private activatePauseButton(index: number) {
    const audio = AudioManager.getInstance();
    switch (index) {
      case 0:
        this.resume();
        break;
      case 1:
        this.finishRun();
        break;
      case 2:
        audio.muted = !audio.muted;
        break;
      case 3:
        audio.musicEnabled = !audio.musicEnabled;
        break;
    }
  }
  private resume(): void {
    this.paused = false;
    this.beginCountdown(RESUME_COUNTDOWN_DURATION);
  }

  private startCountdown(): void {
    if (this.state !== 'ready') return;
    this.beginCountdown(START_COUNTDOWN_DURATION);
  }
  private beginCountdown(duration: number) {
    this.state = 'countdown';
    this.countdownRemaining = duration;
    AudioManager.getInstance().setMix('countdown');
    AudioManager.getInstance().playCount();
  }

  /* ================================================================ */
  /*  Private — game logic                                             */
  /* ================================================================ */

  private finishRun(): void {
    if (this.ended) return;
    this.ended = true;
    this.onGameOver(this.score);
  }

  private finishLevel(): void {
    if (this.ended || !this.levelConfig) return;
    this.ended = true;
    this.onLevelComplete?.(this.levelConfig.level, this.score);
  }

  private collidesWithPipe(c: BirdCollider, pipes: readonly Pipe[]): boolean {
    for (const pipe of pipes) {
      for (const box of pipe.getHitboxes()) {
        if (ellipseIntersectsAABB(c.cx, c.cy, c.rx, c.ry, box)) return true;
      }
    }
    return false;
  }

  /** Ease shrink in/out; never grow while growing would overlap a pipe. */
  private updateScale(dt: number, pipes: readonly Pipe[]): void {
    const target = this.hasReward('shrink') ? SHRINK_FACTOR : 1;
    const next = approachExp(this.scaleFactor, target, SHRINK_EASE_RATE, dt);
    if (next > this.scaleFactor && this.collidesWithPipe(this.bird.getCollider(next), pipes))
      return;
    this.scaleFactor = Math.abs(next - target) < 0.001 ? target : next;
  }

  private updateInvulnerability(dt: number): void {
    if (this.invulnerable <= 0) return;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.bird.opacity =
      this.invulnerable > 0 && Math.floor(this.invulnerable / 0.08) % 2 === 0 ? 0.35 : 1;
  }

  private breakShield(): void {
    this.removeReward('shield');
    this.invulnerable = SHIELD_GRACE_DURATION;
    this.hitStop = SHIELD_HIT_STOP_DURATION;
    this.addShake(SHAKE_SHIELD_INTENSITY);
    this.particles.emit(
      this.bird.centerX,
      this.bird.centerY,
      REWARD_PARTICLE_COUNT * 2,
      COLORS.particles.reward,
      {
        speedMin: 2,
        speedMax: 5,
      },
    );
    AudioManager.getInstance().breakShield();
    this.vibrate(20);
  }

  private addShake(intensity: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = SHAKE_DURATION;
  }

  private tickEffects(dt: number): void {
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime === 0) this.shakeIntensity = 0;
    this.flashAlpha = Math.max(0, this.flashAlpha - FLASH_DECAY_RATE * dt);
  }

  private vibrate(ms: number): void {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* unsupported */
    }
  }

  private autoPause(): void {
    if (this.state === 'playing' && !this.paused) {
      this.paused = true;
      AudioManager.getInstance().setMix('paused');
      AudioManager.getInstance().playClick();
      this.pauseSelectedIndex = 0;
    }
  }

  private die(cause: DeathCause): void {
    if (this.state === 'dying' || this.state === 'dead') return;
    this.state = 'dying';
    this.deathTimer = 0;
    this.bird.die(cause);
    this.hitStop = HIT_STOP_DURATION;
    this.addShake(SHAKE_DEATH_INTENSITY);
    this.flashAlpha = this.reducedMotion ? 0.25 : 0.55;
    AudioManager.getInstance().playCollision();
    this.particles.emit(
      this.bird.centerX,
      this.bird.centerY,
      DEATH_PARTICLE_COUNT,
      COLORS.particles.death,
    );
    this.vibrate(40);
  }

  /* -------- rewards -------- */

  private activateReward(type: RewardType): void {
    // Refresh if already active
    this.activeRewards = this.activeRewards.filter((r) => r.type !== type);

    const duration = rewardDuration(type);
    this.activeRewards.push({ type, remaining: duration, duration });

    if (type === 'multiplier') {
      this.scoreMultiplier = Math.random() < 0.3 ? SCORE_MULTIPLIER_3X : SCORE_MULTIPLIER_2X;
    }
  }

  private tickRewardTimers(dt: number): void {
    for (let i = this.activeRewards.length - 1; i >= 0; i--) {
      const reward = this.activeRewards[i];
      if (reward.remaining !== Infinity) {
        reward.remaining -= dt;
        if (reward.remaining <= 0) {
          if (reward.type === 'multiplier') {
            this.scoreMultiplier = 1;
          }
          if (reward.type === 'slowmo') AudioManager.getInstance().setMix('flight');
          this.activeRewards.splice(i, 1);
        }
      }
    }
  }

  private hasReward(type: RewardType): boolean {
    return this.activeRewards.some((r) => r.type === type);
  }

  private removeReward(type: RewardType): void {
    this.activeRewards = this.activeRewards.filter((r) => r.type !== type);
  }

  /* ================================================================ */
  /*  Private — rendering                                              */
  /* ================================================================ */

  private renderHUD(ctx: CanvasRenderingContext2D): void {
    this.hud.render(ctx, {
      score: this.score,
      mode: this.mode,
      timer: this.mode === 'story' ? Math.max(0, this.timer) : undefined,
      level: this.levelConfig?.level,
      activeRewards: this.activeRewards,
      paused: false,
      scoreMultiplier: this.scoreMultiplier,
    });
  }

  private renderShieldGlow(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const r = 30 * Math.max(0.6, this.scaleFactor);
    const g = ctx.createRadialGradient(
      this.bird.centerX,
      this.bird.centerY,
      0,
      this.bird.centerX,
      this.bird.centerY,
      r,
    );
    g.addColorStop(0, '#fff0');
    g.addColorStop(0.75, '#70ecff40');
    g.addColorStop(1, '#44aaffaa');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(
      this.bird.centerX,
      this.bird.centerY,
      30 * Math.max(0.6, this.scaleFactor),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = COLORS.reward.shield;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private renderReadyOverlay(ctx: CanvasRenderingContext2D): void {
    const panel = { x: GAME_WIDTH / 2 - 174, y: GAME_HEIGHT / 2 - 46, w: 348, h: 96 };
    drawPanel(ctx, panel);

    ctx.font = '700 28px "Space Grotesk"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5df';
    ctx.fillText('Ready to fly?', GAME_WIDTH / 2, panel.y + 34);

    ctx.font = '700 14px "Space Grotesk"';
    ctx.fillStyle = '#e2d4d5';
    ctx.fillText('Tap, click or press Space to launch', GAME_WIDTH / 2, panel.y + 64);
  }

  private renderCountdownOverlay(ctx: CanvasRenderingContext2D): void {
    const count = Math.max(1, Math.ceil(this.countdownRemaining));
    const panel = { x: GAME_WIDTH / 2 - 88, y: GAME_HEIGHT / 2 - 92, w: 176, h: 176 };
    drawPanel(ctx, panel);

    ctx.font = '400 82px Anton';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5df';
    ctx.fillText(`${count}`, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10);

    ctx.font = '700 14px "Space Grotesk"';
    ctx.fillStyle = '#e2d4d5';
    ctx.fillText('Get ready', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 48);
  }

  private renderDeadOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const panel = {
      x: GAME_WIDTH / 2 - 154,
      y: GAME_HEIGHT - GROUND_HEIGHT - 54,
      w: 308,
      h: 40,
    };
    drawPanel(ctx, panel);

    ctx.font = '700 14px "Space Grotesk"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5df';
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(Date.now() / 400);
    ctx.fillText('Tap, click, or press Enter to continue', GAME_WIDTH / 2, panel.y + panel.h / 2);
    ctx.globalAlpha = 1;
  }

  private isOverlayActive(): boolean {
    return (
      this.paused || this.state === 'ready' || this.state === 'countdown' || this.state === 'dead'
    );
  }

  private registerListeners(): void {
    this.onVisibilityChange = () => {
      if (document.hidden) this.autoPause();
    };
    this.onWindowBlur = () => this.autoPause();
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('blur', this.onWindowBlur);

    if (!this.canvas) return;

    this.onMouseMove = (e: MouseEvent) => {
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;

      // Update pause menu hover
      if (this.paused) {
        const index = this.pauseButtonAt(pos.x, pos.y);
        if (index >= 0) this.pauseSelectedIndex = index;
      }
    };

    this.onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!this.canvas) return;
      const pos = toCanvasCoords(this.canvas, e.clientX, e.clientY);
      if (
        !this.paused &&
        this.state === 'playing' &&
        pointInRect(pos.x, pos.y, { x: 738, y: 8, w: 46, h: 50 })
      ) {
        this.autoPause();
        return;
      }

      if (this.paused) {
        this.activatePauseButton(this.pauseButtonAt(pos.x, pos.y));
        return;
      }

      // Normal gameplay presses = flap
      this.handleFlap();
    };

    this.onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.canvas || e.touches.length === 0) return;
      const touch = e.touches[0];
      const pos = toCanvasCoords(this.canvas, touch.clientX, touch.clientY);
      if (
        !this.paused &&
        this.state === 'playing' &&
        pointInRect(pos.x, pos.y, { x: 738, y: 8, w: 46, h: 50 })
      ) {
        this.autoPause();
        return;
      }

      if (this.paused) {
        this.activatePauseButton(this.pauseButtonAt(pos.x, pos.y));
        return;
      }

      this.handleFlap();
    };

    this.onKeyDown = (e: KeyboardEvent) => {
      if (!this.paused) return;

      switch (e.key) {
        case 'ArrowUp':
        case 'ArrowLeft':
          e.preventDefault();
          this.pauseSelectedIndex = (this.pauseSelectedIndex + 3) % 4;
          break;
        case 'ArrowDown':
        case 'ArrowRight':
        case 'Tab':
          e.preventDefault();
          this.pauseSelectedIndex = (this.pauseSelectedIndex + 1) % 4;
          break;
      }
    };

    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    document.addEventListener('keydown', this.onKeyDown);
  }

  private unregisterListeners(): void {
    if (this.onVisibilityChange)
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.onWindowBlur) window.removeEventListener('blur', this.onWindowBlur);
    if (this.canvas && this.onMouseMove)
      this.canvas.removeEventListener('mousemove', this.onMouseMove);
    if (this.canvas && this.onMouseDown)
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
    if (this.canvas && this.onTouchStart)
      this.canvas.removeEventListener('touchstart', this.onTouchStart);
    if (this.onKeyDown) document.removeEventListener('keydown', this.onKeyDown);

    this.onVisibilityChange = null;
    this.onWindowBlur = null;
    this.onMouseMove = null;
    this.onMouseDown = null;
    this.onTouchStart = null;
    this.onKeyDown = null;
  }
}
