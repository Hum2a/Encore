import { describe, expect, it } from 'vitest';
import { isSummitChallengeId } from './puzzles.js';

describe('isSummitChallengeId', () => {
  it('matches Summit challenge ids only', () => {
    expect(isSummitChallengeId('summit')).toBe(true);
    expect(isSummitChallengeId('summit-lance')).toBe(true);
    expect(isSummitChallengeId('summitx')).toBe(false);
    expect(isSummitChallengeId('stitch')).toBe(false);
    expect(isSummitChallengeId('summit-')).toBe(false);
  });
});
