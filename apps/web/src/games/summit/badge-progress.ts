import {
  SUMMIT_BADGES,
  summitTrainerIds,
  type BadgeId,
} from '@encore/game-summit';

/** First badge in catalogue order that is not earned yet. */
export function nextUnearnedBadge(earned: ReadonlySet<BadgeId>) {
  return SUMMIT_BADGES.find((b) => !earned.has(b.id)) ?? null;
}

/** Optional progress line under the next-badge description. */
export function nextBadgeProgressLine(
  badge: (typeof SUMMIT_BADGES)[number],
  opts: { winStreak?: number | undefined; trainersBeaten?: number | undefined },
): string | null {
  if (badge.id === 'streak-3' || badge.id === 'streak-7' || badge.id === 'streak-30') {
    const target = Number(badge.id.slice(7));
    const current = opts.winStreak;
    if (current === undefined) return null;
    if (current >= target) return null;
    const left = target - current;
    return `Win streak ${current} of ${target} (${left} more daily win${left === 1 ? '' : 's'}).`;
  }
  if (badge.id === 'every-trainer') {
    const total = summitTrainerIds().length;
    const beaten = opts.trainersBeaten;
    if (beaten === undefined) return null;
    if (beaten >= total) return null;
    const left = total - beaten;
    return `${beaten} of ${total} trainers beaten (${left} left).`;
  }
  return null;
}
