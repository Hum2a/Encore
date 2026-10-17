/** What the archive calendar shows for one day. */
export type DayStatus = 'won' | 'lost' | 'draw' | 'void' | 'unfinished';

/** Compact glyphs on archive tiles and home battle cards. */
export const ARCHIVE_MARK_SHORT: Record<DayStatus, string> = {
  won: 'W',
  lost: 'L',
  draw: 'D',
  void: '-',
  unfinished: '...',
};

/** Hub dashboard bucket for a live challenge today. */
export type TodayDashboardStatus = 'not-started' | 'in-progress' | 'done';

export const TODAY_DASHBOARD_LABEL: Record<TodayDashboardStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  done: 'Done',
};

export interface DayMark {
  status: DayStatus;
  /** The official daily attempt (otherwise an archive replay). */
  official: boolean;
  forfeited: boolean;
}

interface SavedLike {
  playState?: {
    phase?: unknown;
    outcome?: unknown;
    forfeited?: unknown;
    lead?: unknown;
    drafted?: unknown;
    coached?: unknown;
    cleared?: unknown;
    puzzle?: { defaultLead?: unknown };
  } | null;
}

export function todayDashboardStatus(mark: DayMark | undefined): TodayDashboardStatus {
  if (!mark) return 'not-started';
  if (mark.status === 'unfinished') return 'in-progress';
  return 'done';
}

/** Official daily still at the hub with picks or draft progress saved. */
export function summitLeadHasProgress(playState: SavedLike['playState']): boolean {
  if (!playState || playState.phase !== 'lead') return false;
  if (Array.isArray(playState.drafted) && playState.drafted.length > 0) return true;
  if (playState.coached === true) return true;
  if (Array.isArray(playState.cleared) && playState.cleared.length > 0) return true;
  const puzzle = playState.puzzle;
  if (
    typeof playState.lead === 'number' &&
    typeof puzzle?.defaultLead === 'number' &&
    playState.lead !== puzzle.defaultLead
  ) {
    return true;
  }
  return false;
}

export function summitTodayMark(
  gameId: string,
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  date: string,
  tier: 'easy' | 'medium' | 'hard' = 'medium',
): DayMark | undefined {
  return summitArchiveMarks(gameId, rows, tier).get(date);
}

/** True when this challenge has any unfinished official or archive save. */
export function summitHasUnfinishedBattle(
  gameId: string,
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  tier: 'easy' | 'medium' | 'hard' = 'medium',
): boolean {
  for (const mark of summitArchiveMarks(gameId, rows, tier).values()) {
    if (mark.status === 'unfinished') return true;
  }
  return false;
}

const DASHBOARD_SORT: Record<TodayDashboardStatus, number> = {
  'not-started': 0,
  'in-progress': 1,
  done: 2,
};

/** Not-yet-played first, then in progress, then done; name tie-break. */
export function sortTodayDashboardEntries<T extends { name: string; status: TodayDashboardStatus }>(
  entries: readonly T[],
): T[] {
  return [...entries].sort(
    (a, b) =>
      DASHBOARD_SORT[a.status] - DASHBOARD_SORT[b.status] ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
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

/** Earliest archive day (through `through`) matching a status, in UTC date order. */
export function summitArchiveFirstDate(
  marks: Map<string, DayMark>,
  through: string,
  status: DayStatus,
): string | null {
  let found: string | null = null;
  for (const [date, mark] of marks) {
    if (date > through || mark.status !== status) continue;
    if (!found || date < found) found = date;
  }
  return found;
}

export function summitArchiveJumpTargets(
  marks: Map<string, DayMark>,
  through: string,
): { firstUnfinished: string | null; firstLoss: string | null } {
  return {
    firstUnfinished: summitArchiveFirstDate(marks, through, 'unfinished'),
    firstLoss: summitArchiveFirstDate(marks, through, 'lost'),
  };
}
