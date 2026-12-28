import { afterEach, expect, it, vi } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';

function param() {
  return {
    value: 0,
    setTargetAtTime: vi.fn(),
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
}
const connect = (node: unknown) => node;
function setup() {
  const master = param(),
    music = param(),
    cutoff = param();
  const gains = [master, music];
  const sources: { loop: boolean; start: ReturnType<typeof vi.fn> }[] = [];
  class Context {
    state = 'running';
    currentTime = 1;
    destination = {};
    createGain() {
      return { gain: gains.shift() ?? param(), connect };
    }
    createBiquadFilter() {
      return { Q: param(), frequency: cutoff, connect };
    }
    createBufferSource() {
      const source = { loop: false, start: vi.fn(), stop: vi.fn(), playbackRate: param(), connect };
      sources.push(source);
      return source;
    }
    async decodeAudioData() {
      return { duration: 1 };
    }
    async close() {}
  }
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) })),
  );
  vi.stubGlobal('localStorage', { setItem: vi.fn(), getItem: () => null });
  const audio = AudioManager.getInstance();
  audio.init();
  return { audio, master, music, cutoff, sources };
}
afterEach(() => {
  const audio = AudioManager.getInstance();
  audio.destroy();
  audio.muted = false;
  audio.musicEnabled = true;
  audio.setMix('menu');
  vi.unstubAllGlobals();
});

it('keeps a single looping transport through pause, slow motion and retry', async () => {
  const { audio, music, cutoff, sources } = setup();
  audio.init();
  audio.setMix('paused');
  await vi.waitFor(() => expect(sources).toHaveLength(1));
  const paused = music.setTargetAtTime.mock.lastCall![0];
  audio.launch();
  const playing = music.setTargetAtTime.mock.lastCall![0];
  expect(playing).toBeGreaterThan(paused);
  const full = cutoff.setTargetAtTime.mock.lastCall![0];
  audio.playReward('slowmo');
  expect(cutoff.setTargetAtTime.mock.lastCall![0]).toBeLessThan(full);
  audio.playCollision();
  expect(music.setTargetAtTime.mock.lastCall![0]).toBe(0);
  audio.playGameOver();
  audio.launch();
  expect(music.setTargetAtTime.mock.lastCall![0]).toBe(playing);
  expect(sources.filter((s) => s.loop)).toHaveLength(1);
  expect(sources[0].start).toHaveBeenCalledOnce();
});

it('preserves music-off through scene changes and allows effects until master mute', async () => {
  const { audio, master, music, sources } = setup();
  audio.musicEnabled = false;
  await vi.waitFor(() => expect(sources.some((s) => s.loop)).toBe(true));
  audio.launch();
  expect(music.setTargetAtTime.mock.lastCall![0]).toBe(0);
  const count = sources.length;
  audio.playFlap();
  expect(sources.length).toBe(count + 1);
  audio.muted = true;
  audio.playFlap();
  expect(sources.length).toBe(count + 1);
  expect(master.setTargetAtTime.mock.lastCall![0]).toBe(0);
  audio.muted = false;
  expect(master.setTargetAtTime.mock.lastCall![0]).toBe(1);
  expect(music.setTargetAtTime.mock.lastCall![0]).toBe(0);
  expect(localStorage.setItem).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.stringContaining('"musicEnabled":false'),
  );
});
