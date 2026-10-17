import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSummitBattleMusic } from './battle-music.js';

const sfx = vi.hoisted(() => ({
  syncBattleMusic: vi.fn(),
  releaseBattleMusic: vi.fn(),
  unlockGameSfx: vi.fn(),
}));
vi.mock('../lib/game-sfx.js', () => sfx);

function Probe({ phase, music }: { phase: string; music: boolean }) {
  useSummitBattleMusic(phase, { music, musicVolume: 0.7 });
  return null;
}

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('useSummitBattleMusic', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('stays inactive until music is on during a visible battle, then releases on leave', () => {
    act(() => root.render(<Probe phase="battle" music={false} />));
    expect(sfx.syncBattleMusic).toHaveBeenCalledWith({
      enabled: false,
      volume: 0.7,
      active: true,
    });

    act(() => root.render(<Probe phase="battle" music />));
    expect(sfx.syncBattleMusic).toHaveBeenLastCalledWith({
      enabled: true,
      volume: 0.7,
      active: true,
    });

    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(sfx.syncBattleMusic).toHaveBeenLastCalledWith({
      enabled: true,
      volume: 0.7,
      active: false,
    });

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(sfx.syncBattleMusic).toHaveBeenLastCalledWith({
      enabled: true,
      volume: 0.7,
      active: true,
    });

    act(() => root.render(<Probe phase="over" music />));
    expect(sfx.syncBattleMusic).toHaveBeenLastCalledWith({
      enabled: true,
      volume: 0.7,
      active: false,
    });

    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    expect(sfx.unlockGameSfx).toHaveBeenCalled();

    act(() => root.unmount());
    expect(sfx.releaseBattleMusic).toHaveBeenCalled();
  });
});
