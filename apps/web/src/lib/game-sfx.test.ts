import { afterEach, describe, expect, it, vi } from 'vitest';
import { playBattleSfx, playGameSfx } from './game-sfx.js';

describe('game-sfx', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('no-ops when disabled', () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal('AudioContext', AudioContextMock);
    playGameSfx('move', { enabled: false, volume: 0.5, tone: 'soft' });
    expect(AudioContextMock).not.toHaveBeenCalled();
  });

  it('no-ops when volume is zero', () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal('AudioContext', AudioContextMock);
    playGameSfx('move', { enabled: true, volume: 0, tone: 'soft' });
    expect(AudioContextMock).not.toHaveBeenCalled();
  });
});

describe('playBattleSfx', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no-ops when the Summit sound pref is off', () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal('AudioContext', AudioContextMock);
    playBattleSfx('crit', { enabled: false });
    expect(AudioContextMock).not.toHaveBeenCalled();
  });
});
