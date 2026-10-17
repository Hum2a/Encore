import { describe, expect, it } from 'vitest';
import { playMatchesFilters, refreshAgeLabel, sourceDiffSummary } from './admin-day.js';

describe('refreshAgeLabel', () => {
  const t0 = 1_700_000_000_000;

  it('says just now under five seconds', () => {
    expect(refreshAgeLabel(t0, t0 + 4_000)).toBe('Updated just now');
  });

  it('counts seconds then minutes', () => {
    expect(refreshAgeLabel(t0, t0 + 20_000)).toBe('Updated 20s ago');
    expect(refreshAgeLabel(t0, t0 + 125_000)).toBe('Updated 2m ago');
  });
});

describe('sourceDiffSummary', () => {
  it('reports a match and the first differing line', () => {
    expect(sourceDiffSummary('a\nb', 'a\nb')).toBe('Matches the saved source.');
    expect(sourceDiffSummary('a\nb', 'a\nc\nd')).toBe('+1 lines. First difference on line 2.');
  });
});

describe('playMatchesFilters', () => {
  const row = {
    game_id: 'stitch',
    status: 'completed',
    date: '2026-10-16',
    created_at: '2026-10-16T01:00:00Z',
  };

  it('filters game, day, and outcome together', () => {
    expect(playMatchesFilters(row, { game: 'sti', day: '2026-10-16', outcome: 'completed' })).toBe(
      true,
    );
    expect(playMatchesFilters(row, { game: 'weave', day: '', outcome: '' })).toBe(false);
    expect(playMatchesFilters(row, { game: '', day: '2026-01-01', outcome: '' })).toBe(false);
    expect(playMatchesFilters(row, { game: '', day: '', outcome: 'failed' })).toBe(false);
  });
});
