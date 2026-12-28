import { STORAGE_SETTINGS_KEY } from '../utils/constants';
import type { BirdSkin, RewardType } from '../utils/types';
import track from './clips/afterglow.mp3';
import wingA from './clips/wing-a.wav';
import wingB from './clips/wing-b.wav';
import impact from './clips/impact.wav';
import ping from './clips/ping.wav';

const clips = { wingA, wingB, impact, ping, track };
type Clip = keyof typeof clips;
const DEFAULT_BIRD_SKIN: BirdSkin = 'default';
function isBirdSkin(value: unknown): value is BirdSkin {
  return value === 'default' || value === 'bee';
}
interface AudioSettings {
  muted: boolean;
  musicEnabled: boolean;
  birdSkin: BirdSkin;
}

// Level, low-pass cutoff (Hz), smoothing time constant (seconds).
const mixes = {
  menu: [0.17, 3200, 0.22],
  ready: [0.14, 1700, 0.18],
  countdown: [0.21, 5200, 0.2],
  flight: [0.34, 18500, 0.08],
  slowmo: [0.26, 1250, 0.16],
  paused: [0.09, 710, 0.075],
  impact: [0, 420, 0.035],
  result: [0.12, 2300, 0.32],
} as const;
type Mix = keyof typeof mixes;
type Graph = {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  filter: BiquadFilterNode;
  buffers: Map<Clip, AudioBuffer>;
  loading: Map<Clip, Promise<void>>;
};

// The music transport runs continuously so every retry and level transition
// can change the mix without replaying the opening phrase.
export class AudioManager {
  private static instance: AudioManager | null = null;
  static getInstance(): AudioManager {
    return (this.instance ??= new AudioManager());
  }
  private graph?: Graph;
  private mix: Mix = 'menu';
  private wingIndex = 0;
  private lastWing = -1;
  private _muted: boolean;
  private _musicEnabled: boolean;
  private _birdSkin: BirdSkin;
  private constructor() {
    const settings = this.loadSettings();
    this._muted = settings.muted;
    this._musicEnabled = settings.musicEnabled;
    this._birdSkin = settings.birdSkin;
  }

  /** Called in capture phase, including when a scene consumes the gesture. */
  init = () => {
    if (typeof AudioContext === 'undefined') return;
    if (!this.graph) {
      try {
        const ctx = new AudioContext({ latencyHint: 'interactive' });
        const master = ctx.createGain(),
          music = ctx.createGain(),
          filter = ctx.createBiquadFilter();
        master.gain.value = this.muted ? 0 : 1;
        music.gain.value = 0;
        filter.type = 'lowpass';
        filter.Q.value = -3;
        filter.connect(music).connect(master).connect(ctx.destination);
        const graph: Graph = { ctx, master, music, filter, buffers: new Map(), loading: new Map() };
        this.graph = graph;
        this.applyMix();
        for (const name of Object.keys(clips) as Clip[])
          graph.loading.set(name, this.load(graph, name));
      } catch {
        return;
      }
    }
    const ctx = this.graph.ctx;
    if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => {});
  };
  private async load(graph: Graph, name: Clip) {
    try {
      const response = await fetch(clips[name]);
      if (!response.ok) throw new Error(String(response.status));
      const buffer = await graph.ctx.decodeAudioData(await response.arrayBuffer());
      if (this.graph !== graph) return;
      graph.buffers.set(name, buffer);
      if (name === 'track') {
        const source = graph.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(graph.filter);
        source.start();
      }
    } catch {
      console.warn('Audio clip unavailable:', name);
    } finally {
      graph.loading.delete(name);
    }
  }
  visibility = () => {
    const ctx = this.graph?.ctx;
    if (!ctx) return;
    void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  };
  destroy() {
    const graph = this.graph;
    this.graph = undefined;
    this.lastWing = -1;
    if (graph) void graph.ctx.close().catch(() => {});
  }
  get muted() {
    return this._muted;
  }
  set muted(value: boolean) {
    this._muted = value;
    this.saveSettings();
    const g = this.graph;
    if (g) g.master.gain.setTargetAtTime(value ? 0 : 1, g.ctx.currentTime, 0.007);
    if (!value) this.playClick();
  }
  get musicEnabled() {
    return this._musicEnabled;
  }
  set musicEnabled(value: boolean) {
    this._musicEnabled = value;
    this.saveSettings();
    this.applyMix();
    this.playClick();
  }
  get birdSkin() {
    return this._birdSkin;
  }
  set birdSkin(value: BirdSkin) {
    this._birdSkin = value;
    this.saveSettings();
  }
  setMix(mode: Mix) {
    this.mix = mode;
    this.applyMix();
  }
  private applyMix() {
    const g = this.graph;
    if (!g) return;
    const [volume, hz, smooth] = mixes[this.mix];
    const t = g.ctx.currentTime;
    g.music.gain.setTargetAtTime(
      this.musicEnabled ? volume : 0,
      t,
      this.musicEnabled ? smooth : 0.025,
    );
    g.filter.frequency.setTargetAtTime(hz, t, smooth);
  }
  // Preserve natural onsets. Shortened UI transients get a release envelope.
  private cue(
    name: Exclude<Clip, 'track'>,
    volume: number,
    rate = 1,
    delay = 0,
    length = Infinity,
    pan = 0,
  ) {
    const graph = this.graph;
    if (!graph || this.muted || document.hidden) return;
    const { ctx, master } = graph;
    const trigger = () => {
      const buffer = graph.buffers.get(name);
      if (!buffer || this.graph !== graph || this.muted || document.hidden) return;
      const src = ctx.createBufferSource(),
        gain = ctx.createGain();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      const start = ctx.currentTime + delay;
      const duration = Math.min(length, buffer.duration / rate);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.setValueAtTime(volume, start + duration * 0.55);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      src.connect(gain);
      if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        gain.connect(p).connect(master);
      } else gain.connect(master);
      src.start(start);
      src.stop(start + duration);
    };
    if (graph.buffers.has(name)) trigger();
    else {
      // Allow the very first menu click to finish decoding. Drop stale events.
      const when = performance.now();
      void graph.loading.get(name)?.then(() => {
        if (performance.now() - when < 140) trigger();
      });
    }
  }
  playClick() {
    this.cue('impact', 0.2, 2.15, 0, 0.044);
    this.cue('ping', 0.085, 0.66, 0, 0.085);
  }
  playFlap() {
    const t = this.graph?.ctx.currentTime ?? 0;
    const rapid = t - this.lastWing < 0.16;
    this.lastWing = t;
    const i = this.wingIndex++ % 4;
    const rate = [1.09, 1.15, 1.02, 1.08][i] * (this.birdSkin === 'bee' ? 1.17 : 1);
    this.cue(i % 2 ? 'wingB' : 'wingA', rapid ? 0.23 : 0.43, rate, 0, 0.21, i % 2 ? 0.1 : -0.1);
  }
  playCount() {
    this.cue('impact', 0.27, 1.7, 0, 0.09);
    this.cue('ping', 0.18, 0.66, 0, 0.14);
  }
  launch(slowmo = false) {
    this.setMix(slowmo ? 'slowmo' : 'flight');
    this.cue('wingB', 0.26, 0.66, 0, 0.35, 0.35);
    this.cue('ping', 0.24, 1, 0, 0.36);
  }
  playScore() {
    this.cue('ping', 0.25, 1.058, 0, 0.32);
    this.cue('ping', 0.08, 1.586, 0.085, 0.23, 0.27);
  }
  playCollision() {
    this.setMix('impact');
    this.cue('impact', 0.72, 0.94);
    this.cue('wingA', 0.34, 0.48, 0.04);
    this.cue('ping', 0.14, 0.265, 0.08, 0.95);
  }
  playReward(type: RewardType) {
    if (type === 'slowmo') this.setMix('slowmo');
    const rate = { multiplier: 1.586, shield: 0.793, slowmo: 0.529, shrink: 1.188 }[type];
    this.cue('wingA', 0.29, 1.35);
    this.cue('ping', 0.3, rate, 0, 0.45, -0.2);
    this.cue('ping', 0.22, rate * 1.5, 0.1, 0.45, 0.25);
  }
  breakShield() {
    this.cue('impact', 0.56, 1.65);
    this.cue('ping', 0.17, 1.59, 0, 0.15);
    this.cue('wingB', 0.45, 0.75);
  }
  playLevelComplete() {
    this.setMix('result');
    this.cue('wingB', 0.45, 0.61);
    for (const [i, rate] of [0.529, 0.793, 1.058, 1.586].entries())
      this.cue('ping', 0.3 - i * 0.034, rate, i * 0.097, 0.7, i * 0.19 - 0.3);
  }
  playGameOver() {
    this.setMix('result');
    this.cue('impact', 0.33, 0.78);
    this.cue('ping', 0.14, 0.396, 0.05, 0.75);
  }

  /** Load audio settings from localStorage. */
  private loadSettings(): AudioSettings {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          'muted' in parsed &&
          'musicEnabled' in parsed
        ) {
          const obj = parsed as Record<string, unknown>;
          return {
            muted: typeof obj['muted'] === 'boolean' ? obj['muted'] : false,
            musicEnabled: typeof obj['musicEnabled'] === 'boolean' ? obj['musicEnabled'] : true,
            birdSkin: isBirdSkin(obj['birdSkin']) ? obj['birdSkin'] : DEFAULT_BIRD_SKIN,
          };
        }
      }
    } catch {
      // Corrupted data — fall through to defaults.
    }
    return { muted: false, musicEnabled: true, birdSkin: DEFAULT_BIRD_SKIN };
  }

  /** Persist current audio settings to localStorage. */
  private saveSettings(): void {
    try {
      const settings: AudioSettings = {
        muted: this._muted,
        musicEnabled: this._musicEnabled,
        birdSkin: this._birdSkin,
      };
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // localStorage may be unavailable (private browsing) — ignore.
    }
  }
}
