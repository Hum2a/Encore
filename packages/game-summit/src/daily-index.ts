import DAILY_INDEX from './generated/daily-index.json' with { type: 'json' };

/**
 * Pre-validated daily index (section 4.3; ADR 0024 addendum): per challenge
 * version, the generation attempt chosen offline for each date by
 * `npm run summit:daily-index`, which simulates the competent bot against the
 * day's candidates and keeps the first one inside the balance band.
 * Append-only: a date's entry never changes once written.
 */
const INDEX = DAILY_INDEX as Readonly<Record<string, Readonly<Record<string, number>>>>;

export function dailyIndexKey(challengeId: string, version: number): string {
  return `${challengeId}@${version}`;
}

/** The pinned attempt for an official daily, or undefined (use the static checks). */
export function dailyAttempt(
  challengeId: string,
  version: number,
  date: string,
): number | undefined {
  return INDEX[dailyIndexKey(challengeId, version)]?.[date];
}
