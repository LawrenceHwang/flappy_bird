import { AudioManager } from '../audio/AudioManager';
import { approachExp, ellipseIntersectsAABB } from '../engine/Physics';
import { Background } from '../entities/Background';
import { Bird, type BirdCollider, type DeathCause } from '../entities/Bird';
import { ParticleEmitter } from '../entities/Particles';
import type { Pipe } from '../entities/Pipe';
import { PipeManager } from '../entities/PipeManager';
import { RewardManager } from '../entities/RewardManager';
import { REWARD_META } from '../graphics/assets';
import { chamferPath, drawKeyLegend, drawPanel, monoLabel } from '../graphics/ui-kit';
import { HUD } from '../ui/HUD';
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

interface FloatingPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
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
  private visualTime = 0;
  private countdownRemaining = 0;
  private countdownTotal = START_COUNTDOWN_DURATION;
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
  private pops: FloatingPop[] = [];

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
    this.visualTime = 0;
    this.countdownRemaining = 0;
    this.countdownTotal = START_COUNTDOWN_DURATION;
    this.ended = false;
    this.hasStartedOnce = false;
    this.deadTime = 0;
    this.hitStop = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.invulnerable = 0;
    this.speedMult = 1;
    this.pops = [];
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.pauseSelectedIndex = 0;
    this.hud = new HUD();

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    this.registerListeners();
  }

  exit(): void {
    if (this.canvas) this.canvas.style.cursor = '';
    this.unregisterListeners();
  }

  /* ================================================================ */
  /*  Input                                                            */
  /* ================================================================ */

  handleInput(action: InputAction): void {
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

  update(dt: number): void {
    if (this.paused) return;
    this.visualTime += dt;
    this.tickEffects(dt);

    if (this.state === 'ready') {
      this.bird.idle(dt);
      this.background.update(dt, 0);
      return;
    }

    if (this.state === 'countdown') {
      if (!this.hasStartedOnce) {
        this.bird.idle(dt);
        this.background.update(dt, 0);
      }
      const count = Math.ceil(this.countdownRemaining);
      this.countdownRemaining -= dt;
      if (this.countdownRemaining > 0 && Math.ceil(this.countdownRemaining) < count) {
        AudioManager.getInstance().playCount();
      }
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
    let passedPerfect = false;
    for (const pipe of pipes) {
      if (pipe.passedAt === null && pipe.x + pipe.width / 2 < this.bird.centerX) {
        pipe.passedAt = this.gameTime;
        const isPerfect = Math.abs(this.bird.centerY - pipe.gapY) < pipe.gapSize * 0.1;
        this.bird.crossGate(isPerfect);
        passedPerfect = passedPerfect || isPerfect;
        passedCount++;
      }
    }
    if (passedCount > 0) {
      const gained = passedCount * this.scoreMultiplier;
      this.score += gained;
      AudioManager.getInstance().playScore();
      if (!this.reducedMotion) {
        this.pops.push({
          x: this.bird.centerX - 24,
          y: this.bird.centerY - 22,
          text: passedPerfect ? `PERFECT +${gained}` : `+${gained}`,
          color: passedPerfect ? '#ffe284' : '#7ef9ff',
          life: 0.65,
          maxLife: 0.65,
        });
      }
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
        const meta = REWARD_META[collected];
        this.particles.emit(this.bird.centerX, this.bird.centerY, 1, [meta.primary], {
          kind: 'ring',
          radiusMin: 18,
          radiusMax: 20,
          lifeMin: 0.36,
          lifeMax: 0.36,
        });
        this.particles.emit(
          this.bird.centerX,
          this.bird.centerY,
          REWARD_PARTICLE_COUNT,
          [meta.primary, '#fff6df', meta.deep],
          { kind: 'spark', speedMin: 1.6, speedMax: 4.2 },
        );
      }
    }

    this.tickRewardTimers(dt);
  }

  /* ================================================================ */
  /*  Render                                                           */
  /* ================================================================ */

  render(ctx: CanvasRenderingContext2D): void {
    const shaking = this.shakeTime > 0 && this.shakeIntensity > 0;
    if (shaking) {
      const falloff = this.shakeTime / SHAKE_DURATION;
      const mag = this.shakeIntensity * falloff * falloff;
      ctx.save();
      ctx.fillStyle = this.skyBottom;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    // Background sunset harbor
    this.background.render(ctx, this.skyTop, this.skyBottom, false, this.reducedMotion);

    // Subtle slow-motion atmospheric rim vignette when slowmo is active
    if (this.speedMult < 0.92) {
      const strength = Math.min(1, (1 - this.speedMult) * 2) * 0.22;
      ctx.save();
      const slowVig = ctx.createRadialGradient(400, 225, 210, 400, 225, 500);
      slowVig.addColorStop(0, 'rgba(130, 86, 255, 0)');
      slowVig.addColorStop(1, `rgba(130, 86, 255, ${strength.toFixed(3)})`);
      ctx.fillStyle = slowVig;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.restore();
    }

    // Pipes
    this.pipeManager.render(ctx, {
      time: this.gameTime,
      birdX: this.bird.centerX,
      birdY: this.bird.centerY,
      reducedMotion: this.reducedMotion,
    });

    // Rewards
    this.rewardManager?.render(ctx);

    // Bird (with sculpted Fresnel shield dome if active)
    this.bird.render(ctx, this.scaleFactor, this.reducedMotion);
    if (this.hasReward('shield')) {
      this.renderShieldGlow(ctx);
    }

    // Particles
    this.particles.render(ctx);

    // Floating rear-quarter gate pass telemetry pops (never obstructs ahead of pilot)
    if (this.pops.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 11px "IBM Plex Mono"';
      for (const pop of this.pops) {
        const ratio = Math.max(0, pop.life / pop.maxLife);
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.shadowColor = 'rgba(8, 8, 24, 0.85)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    if (shaking) ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 248, 236, ${this.flashAlpha})`;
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
      this.bird.centerX - 18,
      this.bird.centerY + 6,
      FLAP_PARTICLE_COUNT,
      this.birdSkin === 'bee'
        ? ['#fff4dc', '#76f7ee', '#ffbe70']
        : ['#fff6e4', '#ffd894', '#dbe5ff'],
      {
        kind: 'wisp',
        direction: Math.PI * 0.86,
        speedMin: 1.5,
        speedMax: 3.0,
        lifeMin: 0.2,
        lifeMax: 0.36,
        radiusMin: 1.4,
        radiusMax: 2.6,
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
    this.countdownTotal = duration;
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
    if (next > this.scaleFactor && this.collidesWithPipe(this.bird.getCollider(next), pipes)) {
      return;
    }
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
    this.particles.emit(this.bird.centerX, this.bird.centerY, 1, ['#7ef4ff'], {
      kind: 'ring',
      radiusMin: 24,
      radiusMax: 26,
      lifeMin: 0.4,
      lifeMax: 0.4,
    });
    this.particles.emit(
      this.bird.centerX,
      this.bird.centerY,
      REWARD_PARTICLE_COUNT * 2,
      ['#7ef4ff', '#d8fcff', '#2e9bff'],
      {
        kind: 'spark',
        speedMin: 2.2,
        speedMax: 5.2,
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

    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i];
      pop.life -= dt;
      pop.y -= 28 * dt;
      pop.x -= 18 * dt;
      if (pop.life <= 0) this.pops.splice(i, 1);
    }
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
    this.flashAlpha = this.reducedMotion ? 0.22 : 0.48;
    AudioManager.getInstance().playCollision();
    this.particles.emit(
      this.bird.centerX,
      this.bird.centerY,
      Math.ceil(DEATH_PARTICLE_COUNT * 0.7),
      COLORS.particles.death,
      { kind: 'spark', speedMin: 1.8, speedMax: 5.2 },
    );
    this.particles.emit(
      this.bird.centerX,
      this.bird.centerY,
      6,
      this.birdSkin === 'bee'
        ? ['#d43e22', '#ff8b40', '#2cc4c4']
        : ['#2c427a', '#636cb0', '#f23330'],
      { kind: 'feather', speedMin: 1.2, speedMax: 3.6, lifeMin: 0.55, lifeMax: 1.0, radiusMin: 2.8, radiusMax: 4.5 },
    );
    this.vibrate(40);
  }

  /* -------- rewards -------- */

  private activateReward(type: RewardType): void {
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
    const cx = this.bird.centerX;
    const cy = this.bird.centerY;
    const r = 30 * Math.max(0.62, this.scaleFactor);
    const spin = this.reducedMotion ? 0 : this.visualTime * 1.4;

    // Translucent Fresnel protective energy dome
    const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.2, cx, cy, r);
    g.addColorStop(0, 'rgba(220, 252, 255, 0.02)');
    g.addColorStop(0.68, 'rgba(84, 224, 255, 0.14)');
    g.addColorStop(0.92, 'rgba(92, 212, 255, 0.48)');
    g.addColorStop(1, 'rgba(210, 250, 255, 0.68)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer rim & rotating specular shield arcs
    ctx.strokeStyle = 'rgba(130, 238, 255, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin);
    ctx.strokeStyle = 'rgba(235, 253, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, -2.55, -1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0.65, 1.25);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  /** Cinematic, transparent launch prompt — keeps the pilot and setting sun unobstructed! */
  private renderReadyOverlay(ctx: CanvasRenderingContext2D): void {
    const modeLabel =
      this.mode === 'story' && this.levelConfig
        ? `STORY MODE  //  STAGE ${String(this.levelConfig.level).padStart(2, '0')} OF 20`
        : 'INFINITE MODE  //  HARBOR CORRIDOR';

    ctx.save();
    // Subtle translucent header telemetry strip at top
    const topStrip = { x: GAME_WIDTH / 2 - 148, y: 20, w: 296, h: 26 };
    chamferPath(ctx, topStrip, 5);
    ctx.fillStyle = 'rgba(12, 12, 30, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 184, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    monoLabel(ctx, modeLabel, GAME_WIDTH / 2, 33.5, 9.5, '#ffd089', 'center', '1.6px');

    // Floating sleek launch bar positioned cleanly below the horizon
    const bar = { x: GAME_WIDTH / 2 - 178, y: 318, w: 356, h: 62 };
    drawPanel(ctx, bar, { chamfer: 9, alpha: 0.88 });
    // Subtle top amber focus accent
    ctx.save();
    ctx.shadowColor = '#ffad49';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffad49';
    ctx.fillRect(bar.x + 22, bar.y - 0.5, 36, 2.2);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 18.5px "Space Grotesk"';
    ctx.fillStyle = '#fff6e4';
    ctx.fillText('Ready for Takeoff', GAME_WIDTH / 2, bar.y + 21);

    const pulse = this.reducedMotion ? 1 : 0.74 + 0.26 * Math.sin(this.visualTime * 4);
    ctx.globalAlpha = pulse;
    if (matchMedia('(pointer: coarse)').matches) {
      monoLabel(ctx, 'TAP ANYWHERE TO LAUNCH', GAME_WIDTH / 2, bar.y + 44, 10, '#ffd48f', 'center', '1.4px');
    } else {
      drawKeyLegend(
        ctx,
        [
          { key: 'SPACE', action: 'Launch' },
          { key: 'CLICK', action: 'Flap' },
        ],
        GAME_WIDTH / 2,
        bar.y + 44,
        'center',
      );
    }
    ctx.restore();
  }

  /** Animated circular aviation launch reticle — transparent, crisp, zero chunky box. */
  private renderCountdownOverlay(ctx: CanvasRenderingContext2D): void {
    const count = Math.max(1, Math.ceil(this.countdownRemaining));
    const subFrac = this.countdownRemaining - Math.floor(this.countdownRemaining);
    const totalRatio = Math.min(1, Math.max(0, this.countdownRemaining / Math.max(0.01, this.countdownTotal)));
    const cx = GAME_WIDTH / 2;
    const cy = 204;
    const outerR = 64;
    const innerR = 54;

    ctx.save();
    // Translucent obsidian reticle glass disc
    const disc = ctx.createRadialGradient(cx, cy, 8, cx, cy, outerR);
    disc.addColorStop(0, 'rgba(20, 19, 44, 0.82)');
    disc.addColorStop(1, 'rgba(10, 10, 26, 0.9)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle compass registration ticks around perimeter
    ctx.strokeStyle = 'rgba(255, 230, 196, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const r0 = i % 3 === 0 ? outerR - 8 : outerR - 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (outerR - 1), cy + Math.sin(a) * (outerR - 1));
      ctx.stroke();
    }

    // Track ring
    ctx.strokeStyle = 'rgba(255, 224, 186, 0.16)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Live depleting luminous amber progress arc
    ctx.save();
    ctx.shadowColor = 'rgba(255, 174, 72, 0.65)';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffbc5c';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * totalRatio);
    ctx.stroke();
    ctx.restore();

    // Scale-popping countdown display numeral
    const popScale = this.reducedMotion ? 1 : 1 + 0.14 * Math.pow(subFrac, 3);
    ctx.save();
    ctx.translate(cx, cy - 3);
    ctx.scale(popScale, popScale);
    ctx.font = '400 68px Anton';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(8, 7, 22, 0.75)';
    ctx.shadowBlur = 12;
    const numGrad = ctx.createLinearGradient(0, -32, 0, 32);
    numGrad.addColorStop(0, '#fffef6');
    numGrad.addColorStop(1, '#ffd48c');
    ctx.fillStyle = numGrad;
    ctx.fillText(String(count), 0, 0);
    ctx.restore();

    // Crisp translucent caption pill below reticle (always high contrast over horizon)
    const capText = this.hasStartedOnce ? 'RESUMING FLIGHT' : 'LAUNCHING';
    const capRect = { x: cx - 64, y: cy + outerR + 10, w: 128, h: 20 };
    chamferPath(ctx, capRect, 4);
    ctx.fillStyle = 'rgba(11, 11, 28, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 152, 0.28)';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    monoLabel(ctx, capText, cx, capRect.y + 10.5, 9, '#ffd89a', 'center', '1.8px');
    ctx.restore();
  }

  private renderDeadOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const scrim = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    scrim.addColorStop(0, 'rgba(9, 8, 22, 0.18)');
    scrim.addColorStop(1, 'rgba(9, 8, 22, 0.56)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const panel = {
      x: GAME_WIDTH / 2 - 166,
      y: GAME_HEIGHT - GROUND_HEIGHT - 54,
      w: 332,
      h: 40,
    };
    drawPanel(ctx, panel, { chamfer: 7, alpha: 0.94 });

    const pulse = this.reducedMotion ? 1 : 0.76 + 0.24 * Math.sin(this.visualTime * 4.5);
    ctx.globalAlpha = pulse;
    drawKeyLegend(
      ctx,
      [
        { key: 'ENTER', action: 'or' },
        { key: 'TAP', action: 'View Flight Report' },
      ],
      GAME_WIDTH / 2,
      panel.y + panel.h / 2,
      'center',
    );
    ctx.restore();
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

      if (this.paused) {
        const index = this.pauseButtonAt(pos.x, pos.y);
        if (index >= 0) this.pauseSelectedIndex = index;
        this.canvas.style.cursor = index >= 0 ? 'pointer' : '';
      } else if (
        this.state === 'playing' &&
        pointInRect(pos.x, pos.y, { x: 738, y: 8, w: 46, h: 50 })
      ) {
        this.canvas.style.cursor = 'pointer';
      } else {
        this.canvas.style.cursor = '';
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
