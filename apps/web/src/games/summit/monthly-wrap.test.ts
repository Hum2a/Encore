import { describe, expect, it } from 'vitest';
import { monthLabel, monthlyWrap, monthlyWrapText } from './monthly-wrap.js';

const row = (
  date: string,
  outcome: string | null,
  extra: Record<string, unknown> = {},
  key = `summit:daily:${date}:medium`,
) => ({
  key,
  value: { date, playState: { outcome, turns: [{}, {}, {}], ...extra } },
});

describe('monthlyWrap', () => {
  it('counts finished official battles in the month only', () => {
    const wrap = monthlyWrap(
      [
        row('2026-12-01', 'won'),
        row('2026-12-02', 'lost'),
        row('2026-12-02', 'won', { coached: true }, 'summit:daily:2026-12-02:hard'),
        row('2026-12-03', 'draw'),
        row('2026-12-04', null), // unfinished
        row('2026-12-05', 'void'),
        row('2026-12-06', 'won', { practice: true }),
        row('2026-11-30', 'won'), // other month
        { key: 'glyph:daily:2026-12-07', value: { date: '2026-12-07' } }, // not Summit-shaped
      ],
      '2026-12',
    );
    expect(wrap).toMatchObject({
      battles: 4,
      wins: 2,
      losses: 1,
      draws: 1,
      daysPlayed: 3,
      winRate: 50,
      totalTurns: 12,
      coached: 1,
    });
  });

  it('falls back to the date in the key and ignores undated rows', () => {
    const wrap = monthlyWrap(
      [
        {
          key: 'summit:daily:2026-12-10:easy',
          value: { playState: { outcome: 'won', turns: [] } },
        },
        { key: 'summit:daily', value: { playState: { outcome: 'won', turns: [] } } },
      ],
      '2026-12',
    );
    expect(wrap.battles).toBe(1);
    expect(wrap.daysPlayed).toBe(1);
  });

  it('measures the best streak of consecutive winning days', () => {
    const wrap = monthlyWrap(
      [
        row('2026-12-01', 'won'),
        row('2026-12-02', 'won'),
        row('2026-12-03', 'lost'),
        row('2026-12-05', 'won'),
        row('2026-12-06', 'won'),
        row('2026-12-07', 'won'),
      ],
      '2026-12',
    );
    expect(wrap.bestWinStreak).toBe(3);
  });

  it('is empty and honest with no battles', () => {
    const wrap = monthlyWrap([], '2026-12');
    expect(wrap.winRate).toBeNull();
    expect(monthlyWrapText(wrap)).toBe(
      'My Summit wrap for December 2026: no finished battles yet.',
    );
  });

  it('writes shareable text with no new scoring', () => {
    const wrap = monthlyWrap([row('2026-12-01', 'won'), row('2026-12-02', 'won')], '2026-12');
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(monthlyWrapText(wrap)).toBe(
      'My Summit wrap for December 2026: 2 wins, 0 losses · 100% win rate · 2 days played · best streak 2 winning days · 6 turns battled.',
    );
  });
});
