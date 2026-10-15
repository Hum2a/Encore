import { describe, expect, it } from 'vitest';
import {
  GLYPH_LADDER_DEFAULT_ID,
  GLYPH_LADDER_IDS,
  glyphLadderStepLabel,
  pickTodaysRecommended,
} from './glyph-ladder.js';

describe('glyph ladder (M03)', () => {
  it('orders Glyph > Duo > ... > Octo', () => {
    expect(GLYPH_LADDER_IDS).toEqual([
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
    ]);
  });

  it('uses short step labels on the ladder strip', () => {
    expect(glyphLadderStepLabel('glyph')).toBe('Glyph');
    expect(glyphLadderStepLabel('glyph-duo')).toBe('Duo');
    expect(glyphLadderStepLabel('glyph-octo')).toBe('Octo');
  });

  it('recommends the next uncleared ladder step', () => {
    expect(pickTodaysRecommended({})).toBe('glyph');
    expect(
      pickTodaysRecommended({
        glyph: 'cleared',
        'glyph-duo': 'open',
      }),
    ).toBe('glyph-duo');
    expect(
      pickTodaysRecommended({
        glyph: 'cleared',
        'glyph-duo': 'cleared',
        'glyph-trio': 'played',
        'glyph-quad': 'open',
      }),
    ).toBe('glyph-quad');
  });

  it('defaults to Duo when the whole ladder is cleared today', () => {
    const allCleared = Object.fromEntries(GLYPH_LADDER_IDS.map((id) => [id, 'cleared' as const]));
    expect(pickTodaysRecommended(allCleared)).toBe(GLYPH_LADDER_DEFAULT_ID);
  });
});
