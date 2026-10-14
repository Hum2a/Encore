import type { SummitCalendarDay, SummitDayInfo } from '../../lib/admin-api.js';

/** The nightly gate's band (`DEFAULT_GATE`): outside it a day needs a look. */
export const BAND = { floor: 0.15, ceiling: 0.85 };

export function formatWinRate(rate: number | null): string {
  return rate === null ? 'not simulated' : `${Math.round(rate * 100)}%`;
}

export function winRateOutOfBand(rate: number | null): boolean {
  return rate !== null && (rate < BAND.floor || rate > BAND.ceiling);
}

/** The battle players get: the override when there is one. */
export function effectiveDay(day: SummitCalendarDay): SummitDayInfo {
  return day.override?.preview ?? day;
}
