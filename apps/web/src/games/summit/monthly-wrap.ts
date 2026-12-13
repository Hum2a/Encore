/**
 * Monthly Summit wrap (D05): a shareable summary of a player's month, built
 * only from the local play-state rows the hub already loads. No new scoring,
 * no seed or determinism changes, nothing stored or sent anywhere.
 */

export interface MonthlyWrap {
  /** `YYYY-MM` the wrap covers. */
  month: string;
  /** Finished official battles in the month (practice excluded). */
  battles: number;
  wins: number;
  losses: number;
  draws: number;
  /** Distinct UTC days with a finished official battle. */
  daysPlayed: number;
  /** Wins as a percentage of finished battles, or null when none. */
  winRate: number | null;
  /** Longest run of consecutive winning days (a day counts once). */
  bestWinStreak: number;
  /** Total turns across finished battles. */
  totalTurns: number;
  /** Battles where the coach was asked for a lead. */
  coached: number;
}

interface WrapRow {
  key: string;
  value: unknown;
}

function dateOf(row: WrapRow): string | null {
  const value = row.value as { date?: unknown } | null;
  if (value && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date)) {
    return value.date;
  }
  const match = row.key.match(/:daily:(\d{4}-\d{2}-\d{2})(?::|$)/);
  return match?.[1] ?? null;
}

/**
 * Aggregate one month (`YYYY-MM`) from local play-state rows. Only finished,
 * non-practice Summit battles count; unfinished, void, practice, undated and
 * other-month rows are ignored, as are rows that are not Summit-shaped.
 */
export function monthlyWrap(rows: ReadonlyArray<WrapRow>, month: string): MonthlyWrap {
  let battles = 0;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let totalTurns = 0;
  let coached = 0;
  const dayWon = new Map<string, boolean>();

  for (const row of rows) {
    const date = dateOf(row);
    if (!date || !date.startsWith(`${month}-`)) continue;
    const state = (
      row.value as {
        playState?: {
          outcome?: unknown;
          practice?: unknown;
          coached?: unknown;
          turns?: unknown;
        };
      } | null
    )?.playState;
    if (!state || state.practice === true) continue;
    const outcome = state.outcome;
    if (outcome !== 'won' && outcome !== 'lost' && outcome !== 'draw') continue;

    battles += 1;
    if (outcome === 'won') wins += 1;
    else if (outcome === 'lost') losses += 1;
    else draws += 1;
    if (Array.isArray(state.turns)) totalTurns += state.turns.length;
    if (state.coached === true) coached += 1;
    dayWon.set(date, (dayWon.get(date) ?? false) || outcome === 'won');
  }

  // Best streak of consecutive calendar days that each had a win.
  let bestWinStreak = 0;
  let streak = 0;
  let previous: string | null = null;
  for (const date of [...dayWon.keys()].sort()) {
    if (!dayWon.get(date)) {
      streak = 0;
      previous = date;
      continue;
    }
    const dayAfterPrevious =
      previous !== null &&
      Date.parse(`${date}T00:00:00Z`) - Date.parse(`${previous}T00:00:00Z`) === 86_400_000;
    streak = dayAfterPrevious && streak > 0 ? streak + 1 : 1;
    bestWinStreak = Math.max(bestWinStreak, streak);
    previous = date;
  }

  return {
    month,
    battles,
    wins,
    losses,
    draws,
    daysPlayed: dayWon.size,
    winRate: battles === 0 ? null : Math.round((wins / battles) * 100),
    bestWinStreak,
    totalTurns,
    coached,
  };
}

/** "December 2026" from `2026-12`, for headings and share text. */
export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Plain-text wrap for copying or the Web Share API. */
export function monthlyWrapText(wrap: MonthlyWrap): string {
  const label = monthLabel(wrap.month);
  if (wrap.battles === 0) return `My Summit wrap for ${label}: no finished battles yet.`;
  const parts = [
    `${wrap.wins} win${wrap.wins === 1 ? '' : 's'}, ${wrap.losses} loss${wrap.losses === 1 ? '' : 'es'}` +
      (wrap.draws ? `, ${wrap.draws} draw${wrap.draws === 1 ? '' : 's'}` : ''),
    `${wrap.winRate}% win rate`,
    `${wrap.daysPlayed} day${wrap.daysPlayed === 1 ? '' : 's'} played`,
  ];
  if (wrap.bestWinStreak > 1) parts.push(`best streak ${wrap.bestWinStreak} winning days`);
  if (wrap.totalTurns > 0) parts.push(`${wrap.totalTurns} turns battled`);
  return `My Summit wrap for ${label}: ${parts.join(' · ')}.`;
}
