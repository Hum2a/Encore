import type { SummitDayStats } from '@encore/shared';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dayWinRate, leadStats } from './leaderboard-helpers.js';
import { TodayStatsPanel } from './today-stats.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const STATS: SummitDayStats = {
  gameId: 'summit',
  date: '2026-11-02',
  available: true,
  closed: false,
  plays: 10,
  wins: 4,
  scoreBuckets: Array.from({ length: 21 }, (_, i) => (i === 14 ? 4 : i === 3 ? 6 : 0)),
  leadHistogram: { gengar: 6, snorlax: 3, lapras: 1 },
  leadWins: { gengar: 3, snorlax: 1 },
  avgTurns: 18.4,
  viewer: { score: 736, outcome: 'won', percentile: 60, rank: null },
};
const nameOf = (id: string) => id[0]!.toUpperCase() + id.slice(1);

describe('lead stats', () => {
  it('ranks leads by popularity with their win rates', () => {
    expect(leadStats(STATS, nameOf)).toEqual([
      { id: 'gengar', name: 'Gengar', plays: 6, share: 60, winRate: 50 },
      { id: 'snorlax', name: 'Snorlax', plays: 3, share: 30, winRate: 33 },
      { id: 'lapras', name: 'Lapras', plays: 1, share: 10, winRate: 0 },
    ]);
    expect(leadStats(STATS, nameOf, 1)).toHaveLength(1);
  });

  it('has no per-lead win rate before wins were recorded', () => {
    expect(leadStats({ ...STATS, leadWins: {} }, nameOf)[0]!.winRate).toBeNull();
  });

  it('computes the day win rate', () => {
    expect(dayWinRate(STATS)).toBe(40);
    expect(dayWinRate({ plays: 0, wins: 0 })).toBeNull();
  });
});

describe('TodayStatsPanel', () => {
  let root: Root;
  let container: HTMLDivElement;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows win rate, turns, leads and the distribution', () => {
    act(() => root.render(<TodayStatsPanel stats={STATS} nameOf={nameOf} />));
    const text = container.textContent ?? '';
    expect(text).toContain('Today’s battle stats');
    expect(text).toContain('40%');
    expect(text).toContain('18.4');
    expect(text).toContain('Gengar');
    expect(container.querySelectorAll('.summit-lb-chart__bars li')).toHaveLength(21);
  });

  it('renders nothing while the day is hidden', () => {
    act(() =>
      root.render(<TodayStatsPanel stats={{ ...STATS, available: false }} nameOf={nameOf} />),
    );
    expect(container.innerHTML).toBe('');
  });
});
