export interface StreakState {
  readonly currentStreak: number;
  readonly maxStreak: number;
  readonly lastCompletedDate: string | null;
}

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

function dayDiff(from: string, to: string): number {
  const a = parseDate(from).getTime();
  const b = parseDate(to).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Compute the next streak after completing a daily on `completedDate` (YYYY-MM-DD).
 * Consecutive calendar days increment; a gap resets to 1; same-day replays are idempotent.
 */
export function nextStreakState(prev: StreakState, completedDate: string): StreakState {
  const { lastCompletedDate } = prev;

  if (lastCompletedDate === completedDate) {
    return prev;
  }

  if (lastCompletedDate === null) {
    return {
      currentStreak: 1,
      maxStreak: Math.max(prev.maxStreak, 1),
      lastCompletedDate: completedDate,
    };
  }

  const gap = dayDiff(lastCompletedDate, completedDate);
  const currentStreak = gap === 1 ? prev.currentStreak + 1 : 1;

  return {
    currentStreak,
    maxStreak: Math.max(prev.maxStreak, currentStreak),
    lastCompletedDate: completedDate,
  };
}

/**
 * Daily lose: current streak drops to 0. Max is unchanged.
 * If today is already secured (`lastCompletedDate === failedDate`), leave the row as-is.
 */
export function resetStreakOnFail(prev: StreakState, failedDate?: string): StreakState {
  if (failedDate && prev.lastCompletedDate === failedDate) {
    return prev;
  }
  return {
    currentStreak: 0,
    maxStreak: prev.maxStreak,
    lastCompletedDate: prev.lastCompletedDate,
  };
}
