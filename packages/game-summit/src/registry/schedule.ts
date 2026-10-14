import { isIsoDate } from './refs.js';
import type { FrozenChallenge, Schedule } from './schemas.js';

function utcDay(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

function weekday(isoDate: string): number {
  return new Date(utcDay(isoDate) * 86_400_000).getUTCDay();
}

/** The first day a schedule can be live. */
export function scheduleStart(schedule: Schedule): string {
  return schedule.kind === 'dates' ? [...schedule.dates].sort()[0]! : schedule.from;
}

/**
 * Whether `date` has an official battle for a challenge: a version is
 * scheduled that day, or the date is before the challenge's first scheduled
 * day (the beta preview, where every day plays the first version).
 */
export function isOfficialDay(
  date: string,
  versions: ReadonlyArray<Pick<FrozenChallenge, 'schedule'>>,
): boolean {
  if (versions.length === 0) return false;
  if (versions.some((c) => isScheduledOn(c.schedule, date))) return true;
  return versions.every((c) => date < scheduleStart(c.schedule));
}

/** Whether a schedule is live on a UTC calendar date. Pure. */
export function isScheduledOn(schedule: Schedule, isoDate: string): boolean {
  if (!isIsoDate(isoDate)) throw new Error(`Invalid date: ${isoDate}`);
  if (schedule.kind === 'dates') return schedule.dates.includes(isoDate);
  if (isoDate < schedule.from) return false;
  if (schedule.until !== undefined && isoDate > schedule.until) return false;
  if (schedule.kind === 'rotation') {
    const block = Math.floor((utcDay(isoDate) - utcDay(schedule.from)) / schedule.days);
    return block % schedule.of === schedule.slot;
  }
  return schedule.kind === 'daily' || schedule.weekdays.includes(weekday(isoDate));
}

/**
 * Active challenges on a date: one entry per challenge id, sorted by id.
 * When several versions of a challenge are live, the highest version wins,
 * which is how a frozen v1 is cut over to v2 without editing v1.
 */
export function activeChallenges<T extends Pick<FrozenChallenge, 'id' | 'version' | 'schedule'>>(
  isoDate: string,
  challenges: readonly T[],
): T[] {
  const winners = new Map<string, T>();
  for (const challenge of challenges) {
    if (!isScheduledOn(challenge.schedule, isoDate)) continue;
    const current = winners.get(challenge.id);
    if (!current || challenge.version > current.version) winners.set(challenge.id, challenge);
  }
  return [...winners.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The version of one challenge that is live on a date, or null. */
export function resolveChallenge<T extends Pick<FrozenChallenge, 'id' | 'version' | 'schedule'>>(
  id: string,
  isoDate: string,
  challenges: readonly T[],
): T | null {
  return (
    activeChallenges(
      isoDate,
      challenges.filter((c) => c.id === id),
    )[0] ?? null
  );
}
