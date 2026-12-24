import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  playBattleSfx,
  playGameSfx,
  releaseBattleMusic,
  resetGameSfxForTests,
  syncBattleMusic,
  unlockGameSfx,
} from './game-sfx.js';

interface FakeSource {
  buffer: { duration: number } | null;
  loop: boolean;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

interface FakeGain {
  gain: { value: number };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

function installAudio(state: AudioContextState = 'running') {
  const sources: FakeSource[] = [];
  const gains: FakeGain[] = [];
  const ctx = {
    state,
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    close: vi.fn(async () => undefined),
    createGain() {
      const gain: FakeGain = { gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };
      gains.push(gain);
      return gain;
    },
    createBufferSource() {
      const source: FakeSource = {
        buffer: null,
        loop: false,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(function (this: FakeSource) {
          this.onended?.();
        }),
      };
      sources.push(source);
      return source;
    },
    decodeAudioData: vi.fn(async () => ({ duration: 216 })),
  };
  vi.stubGlobal(
    'AudioContext',
    vi.fn(() => ctx),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })),
  );
  return { ctx, sources, gains };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

describe('game-sfx', () => {
  afterEach(() => {
    resetGameSfxForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('no-ops when disabled or silent', () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal('AudioContext', AudioContextMock);
    playGameSfx('move', { enabled: false, volume: 0.5, tone: 'soft' });
    playGameSfx('move', { enabled: true, volume: 0, tone: 'soft' });
    playBattleSfx('crit', { enabled: false });
    expect(AudioContextMock).not.toHaveBeenCalled();
  });

  it('decodes once, drops a duplicate while playing, and disconnects', async () => {
    const { ctx, sources, gains } = installAudio();
    unlockGameSfx();
    playGameSfx('move', { enabled: true, volume: 1, tone: 'soft' });
    playGameSfx('move', { enabled: true, volume: 1, tone: 'arcade' });
    await flush();
    expect(ctx.decodeAudioData).toHaveBeenCalledOnce();
    expect(sources).toHaveLength(1);
    expect(gains[0]!.gain.value).toBeCloseTo(0.45);
    expect(sources[0]!.connect).toHaveBeenCalledOnce();
    sources[0]!.onended?.();
    expect(sources[0]!.disconnect).toHaveBeenCalled();
    playBattleSfx('move', { enabled: true, volume: 1 });
    await flush();
    expect(ctx.decodeAudioData).toHaveBeenCalledTimes(2);
    expect(gains[1]!.gain.value).toBeCloseTo(0.8);
    expect(gains[1]!.gain.value).toBeGreaterThan(gains[0]!.gain.value);
  });

  it('swallows a decode failure', async () => {
    const { ctx, sources } = installAudio();
    ctx.decodeAudioData.mockRejectedValueOnce(new Error('bad ogg'));
    unlockGameSfx();
    expect(() => playBattleSfx('ko', { enabled: true, volume: 1 })).not.toThrow();
    await flush();
    expect(sources).toHaveLength(0);
  });

  it('does not start music while suspended, then resumes from the loop offset', async () => {
    const { ctx, sources, gains } = installAudio('suspended');
    ctx.resume.mockImplementation(async () => undefined);
    unlockGameSfx();
    syncBattleMusic({ enabled: true, volume: 1, active: true });
    await flush();
    expect(sources).toHaveLength(0);

    ctx.state = 'running';
    syncBattleMusic({ enabled: true, volume: 1, active: true });
    await flush();
    expect(sources).toHaveLength(1);
    expect(sources[0]!.loop).toBe(true);
    expect(sources[0]!.start).toHaveBeenCalledWith(0, 0);
    expect(gains[0]!.gain.value).toBeCloseTo(0.15);

    ctx.currentTime = 10;
    syncBattleMusic({ enabled: true, volume: 1, active: false });
    await flush();
    expect(sources[0]!.stop).toHaveBeenCalled();

    syncBattleMusic({ enabled: true, volume: 1, active: true });
    await flush();
    expect(sources[1]!.start).toHaveBeenCalledWith(0, 10);

    syncBattleMusic({ enabled: false, volume: 1, active: true });
    await flush();
    expect(sources[1]!.stop).toHaveBeenCalled();
  });

  it('clamps music volume, mutes silently at 0, and resets the loop offset on release', async () => {
    const { ctx, sources, gains } = installAudio();
    unlockGameSfx();
    syncBattleMusic({ enabled: true, volume: 2, active: true });
    await flush();
    expect(sources).toHaveLength(1);
    expect(gains[0]!.gain.value).toBeCloseTo(0.15);

    syncBattleMusic({ enabled: true, volume: 0, active: true });
    await flush();
    expect(gains[0]!.gain.value).toBe(0);
    expect(sources[0]!.stop).not.toHaveBeenCalled();

    ctx.currentTime = 25;
    releaseBattleMusic();
    expect(sources[0]!.stop).toHaveBeenCalled();
    syncBattleMusic({ enabled: true, volume: 0.5, active: true });
    await flush();
    expect(sources[1]!.start).toHaveBeenCalledWith(0, 0);
    expect(gains[1]!.gain.value).toBeCloseTo(0.075);
  });

  it('stays silent when the bundled track is missing, then retries when available', async () => {
    const { sources } = installAudio();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: false,
      arrayBuffer: async () => new ArrayBuffer(0),
    } as Response);
    unlockGameSfx();
    syncBattleMusic({ enabled: true, volume: 1, active: true });
    await flush();
    expect(sources).toHaveLength(0);

    fetchMock.mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    } as Response);
    syncBattleMusic({ enabled: true, volume: 1, active: true });
    await flush();
    expect(sources).toHaveLength(1);
    expect(sources[0]!.start).toHaveBeenCalledWith(0, 0);
  });
});
