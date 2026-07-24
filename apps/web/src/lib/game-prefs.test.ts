import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ZIP_PREFS_DEFAULTS,
  loadGamePrefs,
  parseZipPrefs,
  patchZipPrefs,
  prefsForPreset,
  saveGamePrefs,
} from './game-prefs.js';

describe('game-prefs', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns defaults for empty / invalid input', () => {
    expect(parseZipPrefs(null)).toEqual(ZIP_PREFS_DEFAULTS);
    expect(parseZipPrefs({ pathWidth: 99 })).toEqual(ZIP_PREFS_DEFAULTS);
  });

  it('merges partial stored prefs against defaults', () => {
    const parsed = parseZipPrefs({ pathColor: '#ff0000', pathWidth: 10 });
    expect(parsed.pathColor).toBe('#ff0000');
    expect(parsed.pathWidth).toBe(10);
    expect(parsed.panelBg).toBe(ZIP_PREFS_DEFAULTS.panelBg);
    expect(parsed.preset).toBe('default');
  });

  it('marks patched prefs as custom unless keepPreset', () => {
    const base = prefsForPreset('soft');
    const custom = patchZipPrefs(base, { pathColor: '#112233' });
    expect(custom.preset).toBe('custom');
    expect(custom.pathColor).toBe('#112233');

    const kept = patchZipPrefs(base, { assistive: true }, { keepPreset: true });
    expect(kept.preset).toBe('soft');
    expect(kept.assistive).toBe(true);
  });

  it('applies named presets', () => {
    const neon = prefsForPreset('neon');
    expect(neon.preset).toBe('neon');
    expect(neon.pathStyle).toBe('glow');
    expect(neon.soundsEnabled).toBe(true);
  });

  it('persists zip prefs to localStorage', () => {
    const next = prefsForPreset('highContrast');
    saveGamePrefs('zip', next);
    expect(loadGamePrefs('zip')).toEqual(next);
  });

  it('ignores unsupported game ids for storage', () => {
    saveGamePrefs('unknown-game', prefsForPreset('neon'));
    expect(localStorage.getItem('encore:unknown-game:prefs')).toBeNull();
    expect(loadGamePrefs('unknown-game')).toEqual(ZIP_PREFS_DEFAULTS);
  });

  it('persists wend prefs', () => {
    const next = prefsForPreset('soft');
    saveGamePrefs('wend', next);
    expect(loadGamePrefs('wend')).toEqual(next);
  });

  it('persists patches prefs', () => {
    const next = prefsForPreset('neon');
    saveGamePrefs('patches', next);
    expect(loadGamePrefs('patches')).toEqual(next);
  });
});
