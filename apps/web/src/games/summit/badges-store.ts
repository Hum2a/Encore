import {
  battleBadges,
  beatEveryTrainer,
  isBadgeId,
  type BadgeId,
  type BadgeResult,
} from '@encore/game-summit';

/** Badges earned on this device (guests; signed-in players also get server badges). */
export const BADGES_KEY = 'encore:summit-badges';

export interface EarnedBadge {
  id: BadgeId;
  gameId: string;
  earnedAt: string;
}

export function loadLocalBadges(): EarnedBadge[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BADGES_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (b): b is EarnedBadge =>
        !!b &&
        typeof b === 'object' &&
        isBadgeId(String((b as EarnedBadge).id)) &&
        typeof (b as EarnedBadge).gameId === 'string' &&
        typeof (b as EarnedBadge).earnedAt === 'string',
    );
  } catch {
    return [];
  }
}

/** One entry per badge, earliest kept. */
export function mergeBadges(...lists: ReadonlyArray<ReadonlyArray<EarnedBadge>>): EarnedBadge[] {
  const byId = new Map<string, EarnedBadge>();
  for (const list of lists) {
    for (const badge of list) {
      const current = byId.get(badge.id);
      if (!current || badge.earnedAt < current.earnedAt) byId.set(badge.id, badge);
    }
  }
  return [...byId.values()];
}

/**
 * Record the badges an official (daily or archive) result earns on this
 * device. `wonChallenges` are the challenges already won here (Hall of Fame),
 * for Beat them all. Returns the newly earned ones.
 */
export function recordLocalBadges(
  gameId: string,
  result: BadgeResult,
  wonChallenges: Iterable<string>,
  now = new Date().toISOString(),
): EarnedBadge[] {
  const ids = battleBadges(result);
  if (ids.length && beatEveryTrainer([...wonChallenges, gameId])) ids.push('every-trainer');
  const current = loadLocalBadges();
  const fresh = ids
    .filter((id) => !current.some((b) => b.id === id))
    .map((id) => ({ id, gameId, earnedAt: now }));
  if (fresh.length) {
    try {
      localStorage.setItem(BADGES_KEY, JSON.stringify([...current, ...fresh]));
    } catch {
      // private mode: the badge still shows on the result
    }
  }
  return fresh;
}
