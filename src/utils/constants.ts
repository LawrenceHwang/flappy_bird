/** Reference resolution the game is designed for */
export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 450;
export const ASPECT_RATIO = GAME_WIDTH / GAME_HEIGHT;

/** Physics tuned for a responsive but forgiving flight arc. */
export const GRAVITY = 0.26;
export const FLAP_VELOCITY = -4.2;
export const TERMINAL_VELOCITY = 8.0;
export const BIRD_X = 150;

/** Bird dimensions */
export const BIRD_WIDTH = 40;
export const BIRD_HEIGHT = 30;
export const BIRD_HITBOX_INSET = 4;

/** Pipe dimensions */
export const PIPE_WIDTH = 60;
export const PIPE_CAP_HEIGHT = 20;
export const PIPE_CAP_OVERHANG = 6;
export const MIN_PIPE_HEIGHT = 50;

/** Ground */
export const GROUND_HEIGHT = 50;

/** Timing */
export const STORY_LEVEL_DURATION = 30;
export const REWARD_SPAWN_CHANCE = 0.08;
export const START_COUNTDOWN_DURATION = 3;

/** Reward durations (seconds) */
export const MULTIPLIER_DURATION = 10;
export const SHIELD_DURATION = Infinity;
export const SLOWMO_DURATION = 5;
export const SHRINK_DURATION = 8;
export const SLOWMO_FACTOR = 0.5;
export const SHRINK_FACTOR = 0.5;

/** Particle counts */
export const FLAP_PARTICLE_COUNT = 4;
export const DEATH_PARTICLE_COUNT = 12;
export const REWARD_PARTICLE_COUNT = 8;

/** Score */
export const SCORE_MULTIPLIER_2X = 2;
export const SCORE_MULTIPLIER_3X = 3;

/** Animation */
export const WING_FLAP_SPEED = 0.15;
export const BIRD_ROTATION_SPEED = 0.08;
export const MAX_BIRD_UP_ROTATION = -0.5;
export const MAX_BIRD_DOWN_ROTATION = 1.2;

/** Scene transitions */
export const FADE_DURATION = 0.3;

/** Storage keys */
export const STORAGE_HIGH_SCORES_KEY = 'flappy_bird_high_scores';
export const STORAGE_SETTINGS_KEY = 'flappy_bird_settings';

/* ── Flight feel (velocities in px per 1/60 s) ─────────────────── */
/** |velocity| below this counts as "apex" and gets reduced gravity. */
export const APEX_VELOCITY_THRESHOLD = 0.9;
export const APEX_GRAVITY_SCALE = 0.6;
export const FALL_GRAVITY_SCALE = 1.15;
/** Nose stays pitched up until the bird falls faster than this. */
export const ROTATION_DIVE_VELOCITY = 2.4;
/** Exponential approach rates (1/s) for rotation. */
export const ROTATION_RISE_RATE = 18;
export const ROTATION_DIVE_RATE = 7;
export const FLAP_SQUASH_DURATION = 0.16;

/* ── Collision shapes ──────────────────────────────────────────── */
/** Bird collider is an ellipse matched to the body art (~85% of visible body). */
export const BIRD_COLLIDER_RX = 14;
export const BIRD_COLLIDER_RY = 10.5;
export const BIRD_COLLIDER_OFFSET_X = -2;
export const BIRD_COLLIDER_OFFSET_Y = -2;
/** Cap hitbox; visible cap art overhangs ~10px, we use 8 to stay forgiving. */
export const PIPE_CAP_HITBOX_OVERHANG = 8;
export const PIPE_CAP_HITBOX_HEIGHT = 24;

/* ── Simulation ────────────────────────────────────────────────── */
export const SIM_MAX_STEP = 1 / 120;
export const SIM_MAX_FRAME_DT = 0.1;

/* ── Death & impact feedback ───────────────────────────────────── */
export const DEATH_POP_VELOCITY = -3.2;
export const DEATH_GRAVITY_SCALE = 1.3;
export const DEATH_MIN_DURATION = 0.9;
export const DEATH_MAX_DURATION = 2.2;
export const HIT_STOP_DURATION = 0.09;
export const SHIELD_HIT_STOP_DURATION = 0.05;
export const SHAKE_DEATH_INTENSITY = 7;
export const SHAKE_SHIELD_INTENSITY = 3;
export const SHAKE_DURATION = 0.35;
export const FLASH_DECAY_RATE = 3.5;

/* ── Power-up feel ─────────────────────────────────────────────── */
export const SHIELD_GRACE_DURATION = 1.0;
export const SLOWMO_EASE_RATE = 4;
export const SHRINK_EASE_RATE = 10;

/* ── Interaction ───────────────────────────────────────────────── */
export const RESUME_COUNTDOWN_DURATION = 1.5;
export const DEAD_INPUT_LOCKOUT = 0.35;
export const IDLE_HOVER_AMPLITUDE = 6;
export const IDLE_HOVER_SPEED = 3.2;
export const AUTO_FLAP_ON_START = true;
export const FLAP_DEBOUNCE_MS = 40;

/* ── Pipe fairness (reachability) ──────────────────────────────── */
/** Conservative sustained climb (~80% of max tap-spam climb ≈ 3.2 px/frame). */
export const MAX_CLIMB_RATE = 2.6;
export const MAX_DROP_RATE = 4.5;
