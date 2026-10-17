import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ZIP_PREFS_DEFAULTS,
  dismissGlyphDuoTutorial,
  glyphShellCssVars,
  isGlyphDuoTutorialDismissed,
  loadGamePrefs,
  parseZipPrefs,
  mergeStitchPrefs,
  prefsForPreset,
  saveGamePrefs,
  shouldShowGlyphDuoTutorial,
  GLYPH_DUO_TUTORIAL_KEY,
} from './game-prefs.js';

describe('game-prefs', () => {
  afterEach(() => {
    try {
      localStorage.clear();
    } catch {
      /* Node without usable localStorage */
    }
    vi.unstubAllGlobals();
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

  it('defaults Glyph tile colors and exposes CSS vars', () => {
    expect(ZIP_PREFS_DEFAULTS.correctFill).toBe('#047857');
    expect(ZIP_PREFS_DEFAULTS.presentFill).toBe('#c2410c');
    expect(ZIP_PREFS_DEFAULTS.absentFill).toBe('#3d4454');
    const parsed = parseZipPrefs({ hardMode: true });
    expect(parsed.correctFill).toBe('#047857');
    expect(parsed.hardMode).toBe(true);
    const neon = prefsForPreset('neon');
    const vars = glyphShellCssVars(neon) as Record<string, string>;
    expect(vars['--glyph-correct']).toBe(neon.correctFill);
    expect(vars['--glyph-present']).toBe(neon.presentFill);
    expect(vars['--glyph-absent']).toBe(neon.absentFill);
  });

  it('persists glyph prefs independently per variant', () => {
    const next = prefsForPreset('highContrast');
    saveGamePrefs('glyph', next);
    saveGamePrefs('glyph-duo', prefsForPreset('soft'));
    expect(loadGamePrefs('glyph')).toEqual(next);
    expect(loadGamePrefs('glyph-duo').preset).toBe('soft');
    expect(loadGamePrefs('glyph-trio')).toEqual(ZIP_PREFS_DEFAULTS);
  });

  it('gates and persists the Glyph Duo first-run tutorial (U07)', () => {
    expect(
      shouldShowGlyphDuoTutorial({
        gameId: 'glyph-duo',
        boardCount: 2,
        dismissed: false,
        status: 'playing',
        guessCount: 0,
      }),
    ).toBe(true);
    expect(
      shouldShowGlyphDuoTutorial({
        gameId: 'glyph',
        boardCount: 1,
        dismissed: false,
        status: 'playing',
        guessCount: 0,
      }),
    ).toBe(false);
    expect(
      shouldShowGlyphDuoTutorial({
        gameId: 'glyph-duo',
        boardCount: 2,
        dismissed: false,
        status: 'playing',
        guessCount: 1,
      }),
    ).toBe(false);
    expect(
      shouldShowGlyphDuoTutorial({
        gameId: 'glyph-duo',
        boardCount: 2,
        dismissed: true,
        status: 'playing',
        guessCount: 0,
      }),
    ).toBe(false);

    const memory = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, String(v)),
      removeItem: (k: string) => void memory.delete(k),
      clear: () => memory.clear(),
    });

    expect(isGlyphDuoTutorialDismissed()).toBe(false);
    dismissGlyphDuoTutorial();
    expect(memory.get(GLYPH_DUO_TUTORIAL_KEY)).toBe('1');
    expect(isGlyphDuoTutorialDismissed()).toBe(true);
  });
});
