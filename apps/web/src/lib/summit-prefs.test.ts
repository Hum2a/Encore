import { describe, expect, it } from 'vitest';
import { parseSummitPrefs, SUMMIT_PREFS_DEFAULTS } from './game-prefs.js';

describe('summit prefs', () => {
  it('defaults: normal text, auto-advance, animations and damage ranges on', () => {
    expect(SUMMIT_PREFS_DEFAULTS).toEqual({
      textSpeed: 'normal',
      autoAdvance: true,
      animations: true,
      damageRanges: true,
      sound: false,
      haptics: true,
      skin: 'encore',
      tier: 'medium',
    });
  });

  it('keeps valid fields and resets invalid ones one by one', () => {
    expect(
      parseSummitPrefs({ textSpeed: 'fast', damageRanges: false, skin: 'Bad Skin!', sound: 'yes' }),
    ).toEqual({ ...SUMMIT_PREFS_DEFAULTS, textSpeed: 'fast', damageRanges: false });
    expect(parseSummitPrefs(null)).toEqual(SUMMIT_PREFS_DEFAULTS);
    expect(parseSummitPrefs({ unknown: 1 })).toEqual(SUMMIT_PREFS_DEFAULTS);
  });
});
