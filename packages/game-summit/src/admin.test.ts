import { describe, expect, it } from 'vitest';
import {
  simulatedWinRate,
  summitDayCandidate,
  summitDayPreview,
  validateSummitOverride,
} from './admin.js';
import { generateSummit } from './generate.js';
import { encodeSummit } from './encode.js';
import { summitContent } from './registry/content.js';
import { dailySeed } from '@encore/engine-core';

const DATE = '2026-11-09';

describe('summit admin preview', () => {
  it('previews the same battle players get for a date', () => {
    const preview = summitDayPreview(DATE);
    const generated = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', DATE, 'medium'),
      DATE,
    );
    expect(preview.encoded).toBe(encodeSummit(generated.puzzle));
    expect(preview.pinned).toBe(true);
    expect(preview.attempt).toBe(generated.attempt);
    expect(preview.team).toHaveLength(generated.puzzle.teamSetIds.length);
    expect(preview.trainer).toBeTruthy();
    expect(preview.balancePassed).toBe(true);
    expect(preview.winRate).toBeGreaterThanOrEqual(0.2);
    expect(preview.winRate).toBeLessThanOrEqual(0.8);
  });

  it('falls back to the first passing attempt for dates outside the index', () => {
    const preview = summitDayPreview('2031-01-01');
    expect(preview.pinned).toBe(false);
    expect(preview.winRate).toBeNull();
    expect(preview.balancePassed).toBe(true);
  });

  it('lists other candidates and rejects bad attempt numbers', () => {
    const candidate = summitDayCandidate(DATE, 0);
    expect(candidate.attempt).toBe(0);
    expect(candidate.encoded).toMatch(/^S\d+\|summit\|/);
    expect(() => summitDayCandidate(DATE, 32)).toThrow();
  });

  it('only reports win rates it has', () => {
    expect(simulatedWinRate('summit', 99, DATE)).toBeNull();
  });
});

describe('validateSummitOverride', () => {
  it('accepts a balanced candidate for the right version', () => {
    const preview = summitDayPreview(DATE);
    const check = validateSummitOverride('summit', DATE, preview.encoded);
    expect(check.ok).toBe(true);
  });

  it('rejects garbage and puzzles for another game', () => {
    expect(validateSummitOverride('summit', DATE, 'nope')).toMatchObject({
      ok: false,
      code: 'bad_puzzle',
    });
    const encoded = summitDayPreview(DATE).encoded;
    expect(validateSummitOverride('summit-other', DATE, encoded)).toMatchObject({ ok: false });
  });

  it('rejects candidates that fail the fair-day checks', () => {
    let unbalanced: string | null = null;
    for (let attempt = 0; attempt < 32 && !unbalanced; attempt++) {
      const candidate = summitDayCandidate(DATE, attempt);
      if (!candidate.balancePassed) unbalanced = candidate.encoded;
    }
    if (!unbalanced) return;
    expect(validateSummitOverride('summit', DATE, unbalanced)).toMatchObject({
      ok: false,
      code: 'unbalanced',
    });
  });
});
