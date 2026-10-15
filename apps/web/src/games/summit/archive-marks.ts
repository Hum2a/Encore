/** What the archive calendar shows for one day. */
export type DayStatus = 'won' | 'lost' | 'draw' | 'void' | 'unfinished';

export interface DayMark {
  status: DayStatus;
  /** The official daily attempt (otherwise an archive replay). */
  official: boolean;
  forfeited: boolean;
}

interface SavedLike {
  playState?: { phase?: unknown; outcome?: unknown; forfeited?: unknown } | null;
}

function markOf(value: unknown, official: boolean): DayMark | null {
  const state = (value as SavedLike | null)?.playState;
  if (!state || typeof state.phase !== 'string') return null;
  if (state.phase === 'lead') return null;
  const outcome = state.outcome;
  const status: DayStatus =
    state.phase !== 'over'
      ? 'unfinished'
      : outcome === 'won' || outcome === 'lost' || outcome === 'draw' || outcome === 'void'
        ? outcome
        : 'unfinished';
  return { status, official, forfeited: state.forfeited === true };
}

/**
 * Day marks from local saves at one difficulty tier (`{game}:daily:{date}:{tier}`
 * and `{game}:archive:{date}`, with `:{tier}` off medium). The official daily
 * wins over an archive replay of the same day. Saves still at the lead pick
 * are not marked.
 */
export function summitArchiveMarks(
  gameId: string,
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  tier: 'easy' | 'medium' | 'hard' = 'medium',
): Map<string, DayMark> {
  const daily = new RegExp(`^${gameId}:daily:(\\d{4}-\\d{2}-\\d{2}):${tier}$`);
  const suffix = tier === 'medium' ? '' : `:${tier}`;
  const archive = new RegExp(`^${gameId}:archive:(\\d{4}-\\d{2}-\\d{2})${suffix}$`);
  const marks = new Map<string, DayMark>();
  for (const { key, value } of rows) {
    const officialDate = daily.exec(key)?.[1];
    const replayDate = officialDate ? undefined : archive.exec(key)?.[1];
    const date = officialDate ?? replayDate;
    if (!date) continue;
    const mark = markOf(value, Boolean(officialDate));
    if (!mark) continue;
    const existing = marks.get(date);
    if (existing?.official && !mark.official) continue;
    marks.set(date, mark);
  }
  return marks;
}

/** Monday-first weeks for a `YYYY-MM` month; null cells pad the first and last week. */
export function monthGrid(month: string): Array<Array<string | null>> {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(year, m - 1, 1));
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const cells: Array<string | null> = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const weeks: Array<Array<string | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** `YYYY-MM` shifted by whole months. */
export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(year, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}
