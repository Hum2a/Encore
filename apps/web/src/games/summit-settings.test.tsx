import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});

const sfx = vi.hoisted(() => ({ playBattleSfx: vi.fn(), unlockGameSfx: vi.fn() }));
const kit = vi.hoisted(() => ({ vibrate: vi.fn() }));
vi.mock('../lib/game-sfx.js', () => sfx);
vi.mock('../lib/analytics.js', () => ({ track: vi.fn() }));
vi.mock('@encore/ui-kit', () => kit);

const { SummitSettingsPanel } = await import('./summit-settings.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('SummitSettingsPanel', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    memory.clear();
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('wires music and SFX sliders and test buttons (S02, M05)', async () => {
    await act(async () => root.render(<SummitSettingsPanel />));
    const ranges = container.querySelectorAll('input[type="range"]');
    expect(ranges).toHaveLength(2);
    const click = async (label: string) => {
      const btn = [...container.querySelectorAll('button')].find((b) => b.textContent === label);
      await act(async () => btn!.click());
    };
    await click('Test sound effect');
    expect(sfx.unlockGameSfx).toHaveBeenCalled();
    expect(sfx.playBattleSfx).toHaveBeenCalled();
    await click('Test haptic buzz');
    expect(kit.vibrate).toHaveBeenCalledWith(35, true);
  });

  it('toggles battle music (mute) and persists volume sliders', async () => {
    await act(async () => root.render(<SummitSettingsPanel />));
    const musicLabel = [...container.querySelectorAll('label')].find((label) =>
      label.textContent?.includes('Battle music'),
    );
    const music = musicLabel!.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(music.checked).toBe(false);

    await act(async () => music.click());
    expect(music.checked).toBe(true);
    expect(sfx.unlockGameSfx).toHaveBeenCalledTimes(1);
    expect(JSON.parse(memory.get('encore:summit-prefs')!).music).toBe(true);

    await act(async () => music.click());
    expect(music.checked).toBe(false);
    expect(sfx.unlockGameSfx).toHaveBeenCalledTimes(1);
    expect(JSON.parse(memory.get('encore:summit-prefs')!).music).toBe(false);

    const musicRange = container.querySelector<HTMLInputElement>('input[type="range"]')!;
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setValue.call(musicRange, '25');
      musicRange.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(JSON.parse(memory.get('encore:summit-prefs')!).musicVolume).toBe(0.25);
  });

  it('shows the tier blurb on first tier change (S08)', async () => {
    await act(async () => root.render(<SummitSettingsPanel />));
    expect(container.textContent).not.toContain('Switching tier keeps today');
    const hard = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Hard');
    await act(async () => hard!.click());
    expect(container.textContent).toContain('Switching tier keeps today');
    await act(async () => {
      [...container.querySelectorAll('button')].find((b) => b.textContent === 'Got it')!.click();
    });
    expect(memory.get('encore:summit-prefs')).toContain('"tierBlurbSeen":true');
  });
});
