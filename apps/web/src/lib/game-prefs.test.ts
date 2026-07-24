import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ZIP_PREFS_DEFAULTS,
  loadGamePrefs,
  parseZipPrefs,
  mergeStitchPrefs,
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
    const custom = mergeStitchPrefs(base, { pathColor: '#112233' });
    expect(custom.preset).toBe('custom');
    expect(custom.pathColor).toBe('#112233');

    const kept = mergeStitchPrefs(base, { assistive: true }, { keepPreset: true });
    expect(kept.preset).toBe('soft');
    expect(kept.assistive).toBe(true);
  });

  it('applies named presets', () => {
    const neon = prefsForPreset('neon');
    expect(neon.preset).toBe('neon');
    expect(neon.pathStyle).toBe('glow');
    expect(neon.soundsEnabled).toBe(true);
  });

  it('persists stitch prefs to localStorage', () => {
    const next = prefsForPreset('highContrast');
    saveGamePrefs('stitch', next);
    expect(loadGamePrefs('stitch')).toEqual(next);
  });

  it('ignores unsupported game ids for storage', () => {
    saveGamePrefs('unknown-game', prefsForPreset('neon'));
    expect(localStorage.getItem('encore:unknown-game:prefs')).toBeNull();
    expect(loadGamePrefs('unknown-game')).toEqual(ZIP_PREFS_DEFAULTS);
  });

  it('persists weave prefs', () => {
    const next = prefsForPreset('soft');
    saveGamePrefs('weave', next);
    expect(loadGamePrefs('weave')).toEqual(next);
  });

  it('persists quilt prefs', () => {
    const next = prefsForPreset('neon');
    saveGamePrefs('quilt', next);
    expect(loadGamePrefs('quilt')).toEqual(next);
  });
});
