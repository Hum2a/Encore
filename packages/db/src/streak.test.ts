import { describe, expect, it } from 'vitest';
import { nextStreakState } from './streak.js';

describe('nextStreakState', () => {
  it('starts at 1 on first completion', () => {
    expect(
      nextStreakState({ currentStreak: 0, maxStreak: 0, lastCompletedDate: null }, '2026-07-07'),
    ).toEqual({ currentStreak: 1, maxStreak: 1, lastCompletedDate: '2026-07-07' });
  });

  it('increments on consecutive days', () => {
    const prev = { currentStreak: 2, maxStreak: 2, lastCompletedDate: '2026-07-06' };
    expect(nextStreakState(prev, '2026-07-07')).toEqual({
      currentStreak: 3,
      maxStreak: 3,
      lastCompletedDate: '2026-07-07',
    });
  });

  it('resets after a gap', () => {
    const prev = { currentStreak: 5, maxStreak: 5, lastCompletedDate: '2026-07-01' };
    expect(nextStreakState(prev, '2026-07-07')).toEqual({
      currentStreak: 1,
      maxStreak: 5,
      lastCompletedDate: '2026-07-07',
    });
  });

  it('is idempotent for same-day completion', () => {
    const prev = { currentStreak: 3, maxStreak: 3, lastCompletedDate: '2026-07-07' };
    expect(nextStreakState(prev, '2026-07-07')).toEqual(prev);
  });
});
