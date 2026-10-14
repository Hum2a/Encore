import { describe, expect, it } from 'vitest';
import {
  dayStreak,
  leftHistogram,
  scoreHistory,
  summitStats,
  winStreak,
  type SummitDayResult,
} from './stats.js';

const r = (
  date: string,
  outcome: SummitDayResult['outcome'],
  left = 0,
  score: number | null = null,
) => ({
  date,
  outcome,
  left,
  score,
});

const history: SummitDayResult[] = [
  r('2026-11-01', 'won', 3, 736),
  r('2026-11-02', 'won', 1, 560),
  r('2026-11-03', 'lost', 0, 120),
  r('2026-11-04', 'won', 3, 700),
  r('2026-11-05', 'void'),
  r('2026-11-06', 'won', 6, 1000),
  r('2026-11-07', 'won', 2, 650),
  r('2026-11-09', 'draw', 0, 200),
  r('2026-11-10', 'won', 1, 540),
];

describe('stats helpers', () => {
  it('counts consecutive UTC days played, alive through yesterday', () => {
    // 01-04 (4 days), the 05 void breaks the run, 06-07, then 09-10.
    expect(dayStreak(history, '2026-11-10')).toEqual({ current: 2, best: 4 });
    expect(dayStreak(history, '2026-11-11')).toEqual({ current: 2, best: 4 });
    expect(dayStreak(history, '2026-11-12')).toEqual({ current: 0, best: 4 });
    expect(dayStreak([], '2026-11-12')).toEqual({ current: 0, best: 0 });
    expect(
      dayStreak([r('2026-12-31', 'won', 1, 550), r('2027-01-01', 'lost')], '2027-01-01'),
    ).toEqual({
      current: 2,
      best: 2,
    });
  });

  it('resets the win streak on a loss or draw but not on a void', () => {
    expect(winStreak(history)).toEqual({ current: 1, best: 3 });
    expect(
      winStreak([r('2026-11-01', 'won', 1), r('2026-11-02', 'void'), r('2026-11-03', 'won', 1)]),
    ).toEqual({
      current: 2,
      best: 2,
    });
  });

  it('builds the left histogram and score history from counted results', () => {
    expect(leftHistogram(history)).toEqual([0, 2, 1, 2, 0, 0, 1]);
    expect(scoreHistory(history).map((s) => s.score)).toEqual([
      736, 560, 120, 700, 1000, 650, 200, 540,
    ]);
  });

  it('keeps the first result per date and sorts by date', () => {
    const shuffled = [
      r('2026-11-02', 'lost'),
      r('2026-11-01', 'won', 2, 600),
      r('2026-11-02', 'won', 6, 1000),
    ];
    expect(scoreHistory(shuffled)).toEqual([{ date: '2026-11-01', score: 600 }]);
    expect(winStreak(shuffled)).toEqual({ current: 0, best: 1 });
  });

  it('summarises a history', () => {
    expect(summitStats(history, '2026-11-10')).toEqual({
      played: 8,
      wins: 6,
      winPct: 75,
      winStreak: { current: 1, best: 3 },
      dayStreak: { current: 2, best: 4 },
      leftHistogram: [0, 2, 1, 2, 0, 0, 1],
      scoreHistory: scoreHistory(history),
    });
    expect(() => dayStreak(history, 'tomorrow')).toThrow(/Invalid date/);
  });
});
