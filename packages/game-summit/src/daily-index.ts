import DAILY_INDEX from './generated/daily-index.json' with { type: 'json' };

/**
 * Pre-validated daily index (section 4.3; ADR 0024 addendum): per challenge
 * version, the generation attempt chosen offline for each date by
 * `npm run summit:daily-index`, which simulates the competent bot against the
 * day's candidates and keeps the first one inside the balance band.
 * Append-only: a date's entry never changes once written.
 *
 * Stored compactly (it ships in the Summit chunk and the generate worker):
 * `{ "<challenge>@<version>": { "from": "YYYY-MM-DD", "attempts": "2.01v..." } }`,
 * one base-32 character per day from `from` (`0`-`9`, `a`-`v` = 0-31) and
 * `.` for a day with no entry (weekly challenges' other days).
 */
export interface CompactDailyIndex {
  readonly [key: string]: { readonly from: string; readonly attempts: string };
}
export type DailyIndexMap = Record<string, Record<string, number>>;

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** `key -> date -> attempt` from the compact file. */
export function decodeDailyIndex(raw: CompactDailyIndex): DailyIndexMap {
  const out: DailyIndexMap = {};
  for (const [key, { from, attempts }] of Object.entries(raw)) {
    const start = dayNumber(from);
    const days: Record<string, number> = {};
    [...attempts].forEach((char, i) => {
      if (char !== '.') days[isoOf(start + i)] = parseInt(char, 32);
    });
    out[key] = days;
  }
  return out;
}

/** The compact file for a `key -> date -> attempt` map (keys and days sorted). */
export function encodeDailyIndex(map: DailyIndexMap): CompactDailyIndex {
  const out: Record<string, { from: string; attempts: string }> = {};
  for (const key of Object.keys(map).sort()) {
    const dates = Object.keys(map[key]!).sort();
    if (!dates.length) continue;
    const start = dayNumber(dates[0]!);
    const end = dayNumber(dates[dates.length - 1]!);
    let attempts = '';
    for (let day = start; day <= end; day++) {
      const attempt = map[key]![isoOf(day)];
      if (attempt !== undefined && (!Number.isInteger(attempt) || attempt < 0 || attempt > 31)) {
        throw new Error(`Daily index attempt out of range: ${key} ${isoOf(day)} ${attempt}`);
      }
      attempts += attempt === undefined ? '.' : attempt.toString(32);
    }
    out[key] = { from: dates[0]!, attempts };
  }
  return out;
}

const RAW = DAILY_INDEX as CompactDailyIndex;

export function dailyIndexKey(challengeId: string, version: number): string {
  return `${challengeId}@${version}`;
}

/** The pinned attempt for an official daily, or undefined (use the static checks). */
export function dailyAttempt(
  challengeId: string,
  version: number,
  date: string,
): number | undefined {
  const entry = RAW[dailyIndexKey(challengeId, version)];
  if (!entry) return undefined;
  const char = entry.attempts[dayNumber(date) - dayNumber(entry.from)];
  return char === undefined || char === '.' ? undefined : parseInt(char, 32);
}
