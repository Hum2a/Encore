import { describe, expect, it } from 'vitest';
import { nextBadgeProgressLine, nextUnearnedBadge } from './badge-progress.js';

describe('badge progress copy', () => {
  it('finds the first unearned badge in catalogue order', () => {
    expect(nextUnearnedBadge(new Set(['first-win']))?.id).toBe('flawless');
    expect(nextUnearnedBadge(new Set())?.id).toBe('first-win');
  });

  it('describes streak and trainer progress', () => {
    expect(nextBadgeProgressLine({ id: 'streak-3', name: '', description: '' }, { winStreak: 1 })).toBe(
      'Win streak 1 of 3 (2 more daily wins).',
    );
    expect(
      nextBadgeProgressLine({ id: 'every-trainer', name: '', description: '' }, { trainersBeaten: 2 }),
    ).toMatch(/2 of \d+ trainers beaten/);
  });
});
