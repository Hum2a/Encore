import { SUMMIT_BADGES } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import { nextBadgeProgressLine, nextUnearnedBadge } from './badge-progress.js';

const badge = (id: (typeof SUMMIT_BADGES)[number]['id']) =>
  SUMMIT_BADGES.find((entry) => entry.id === id)!;

describe('badge progress copy', () => {
  it('finds the first unearned badge in catalogue order', () => {
    expect(nextUnearnedBadge(new Set(['first-win']))?.id).toBe('flawless');
    expect(nextUnearnedBadge(new Set())?.id).toBe('first-win');
  });

  it('describes streak and trainer progress', () => {
    expect(nextBadgeProgressLine(badge('streak-3'), { winStreak: 1 })).toBe(
      'Win streak 1 of 3 (2 more daily wins).',
    );
    expect(nextBadgeProgressLine(badge('every-trainer'), { trainersBeaten: 2 })).toMatch(
      /2 of \d+ trainers beaten/,
    );
  });
});
