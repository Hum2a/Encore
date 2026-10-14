import { isIsoDate } from './registry/refs.js';

/** One official daily result, as kept locally or returned by the API. */
export interface SummitDayResult {
  date: string;
  outcome: 'won' | 'lost' | 'draw' | 'void';
  /** Pokémon left (wins only matter for the histogram). */
  left: number;
  score: number | null;
}

export interface Streak {
  current: number;
  best: number;
}

export interface SummitStats {
  /** Official results with an outcome (voids excluded: no result). */
  played: number;
  wins: number;
  /** 0-100, rounded. */
  winPct: number;
  winStreak: Streak;
  dayStreak: Streak;
  /** Wins by Pokémon left: index 1-6 (index 0 unused). */
  leftHistogram: number[];
  scoreHistory: Array<{ date: string; score: number }>;
}

function dayNumber(isoDate: string): number {
  if (!isIsoDate(isoDate)) throw new Error(`Invalid date: ${isoDate}`);
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Counted results, one per date (first wins), sorted by date. Voids are dropped. */
function counted(results: readonly SummitDayResult[]): SummitDayResult[] {
  const byDate = new Map<string, SummitDayResult>();
  for (const result of results) {
    if (result.outcome !== 'void' && !byDate.has(result.date)) byDate.set(result.date, result);
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Consecutive UTC days played. The current streak is alive if the last day
 * played is today or yesterday (today may not be played yet).
 */
export function dayStreak(results: readonly SummitDayResult[], today: string): Streak {
  const days = counted(results).map((r) => dayNumber(r.date));
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i]! - days[i - 1]! === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const last = days[days.length - 1];
  const alive = last !== undefined && dayNumber(today) - last <= 1;
  return { current: alive ? run : 0, best };
}

/** Consecutive wins in date order; a loss or draw resets, a void changes nothing. */
export function winStreak(results: readonly SummitDayResult[]): Streak {
  let current = 0;
  let best = 0;
  for (const result of counted(results)) {
    current = result.outcome === 'won' ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

export function leftHistogram(results: readonly SummitDayResult[]): number[] {
  const histogram = [0, 0, 0, 0, 0, 0, 0];
  for (const result of counted(results)) {
    if (result.outcome === 'won' && result.left >= 1 && result.left <= 6) histogram[result.left]!++;
  }
  return histogram;
}

export function scoreHistory(
  results: readonly SummitDayResult[],
): Array<{ date: string; score: number }> {
  return counted(results)
    .filter((r): r is SummitDayResult & { score: number } => r.score !== null)
    .map(({ date, score }) => ({ date, score }));
}

export function summitStats(results: readonly SummitDayResult[], today: string): SummitStats {
  const played = counted(results);
  const wins = played.filter((r) => r.outcome === 'won').length;
  return {
    played: played.length,
    wins,
    winPct: played.length ? Math.round((wins * 100) / played.length) : 0,
    winStreak: winStreak(results),
    dayStreak: dayStreak(results, today),
    leftHistogram: leftHistogram(results),
    scoreHistory: scoreHistory(results),
  };
}
