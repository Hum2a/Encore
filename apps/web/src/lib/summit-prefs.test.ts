import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  exportSummitPrefsJson,
  importSummitPrefsJson,
  parseSummitPrefs,
  resetSummitPrefs,
  SUMMIT_PREFS_DEFAULTS,
  SUMMIT_PREFS_KEY,
} from './game-prefs.js';

describe('summit prefs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults: normal text, auto-advance, animations and damage ranges on', () => {
    expect(SUMMIT_PREFS_DEFAULTS).toEqual({
      textSpeed: 'normal',
      autoAdvance: true,
      instantText: false,
      animations: true,
      damageRanges: true,
      sound: false,
      haptics: true,
      music: false,
      musicVolume: 0.7,
      sfxVolume: 0.7,
      soundPromptDismissed: false,
      coachTipDismissed: false,
      tierBlurbSeen: false,
      collapseOpen: {},
      skin: 'encore',
      tier: 'medium',
    });
  });

  it('keeps valid fields and resets invalid ones one by one', () => {
    expect(
      parseSummitPrefs({ textSpeed: 'fast', damageRanges: false, skin: 'Bad Skin!', sound: 'yes' }),
    ).toEqual({ ...SUMMIT_PREFS_DEFAULTS, textSpeed: 'fast', damageRanges: false });
    expect(parseSummitPrefs(null)).toEqual(SUMMIT_PREFS_DEFAULTS);
    expect(parseSummitPrefs({ sound: true }).music).toBe(false);
    expect(parseSummitPrefs({ unknown: 1 })).toEqual(SUMMIT_PREFS_DEFAULTS);
  });

  it('parses collapse open and volume fields', () => {
    expect(
      parseSummitPrefs({
        collapseOpen: { battleLog: false, coach: true, nope: true },
        musicVolume: 0.2,
        sfxVolume: 1.5,
        instantText: true,
      }),
    ).toMatchObject({
      collapseOpen: { battleLog: false, coach: true },
      musicVolume: 0.2,
      sfxVolume: 0.7,
      instantText: true,
    });
  });

  it('exports, imports and resets prefs (S03)', () => {
    const memory = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, String(v)),
      removeItem: (k: string) => void memory.delete(k),
      clear: () => memory.clear(),
    });

    const json = exportSummitPrefsJson({
      ...SUMMIT_PREFS_DEFAULTS,
      textSpeed: 'turbo',
      musicVolume: 0.4,
    });
    expect(json).toContain('"textSpeed": "turbo"');
    expect(importSummitPrefsJson(json)).toMatchObject({ textSpeed: 'turbo', musicVolume: 0.4 });
    expect(importSummitPrefsJson('not-json')).toBeNull();
    expect(resetSummitPrefs()).toEqual(SUMMIT_PREFS_DEFAULTS);
    expect(JSON.parse(memory.get(SUMMIT_PREFS_KEY)!)).toMatchObject({ textSpeed: 'normal' });
  });
});
