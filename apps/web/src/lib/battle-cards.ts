import {
  isChallengeDay,
  latestChallenge,
  nextChallengeDay,
  type ChallengeInfo,
} from '@encore/game-summit/challenges';
import type { PlayerCatalogEntry } from '../games/registry.js';

/** Modifier chips on a battle card. */
export const MODIFIER_LABEL: Readonly<Record<string, string>> = {
  inverse: 'Inverse types',
  startingWeather: 'Starting weather',
  randomFoe: 'Random foe',
  levelOverride: 'Level cap',
  itemClause: 'Item clause',
  sleepClause: 'Sleep clause',
  speciesClause: 'Species clause',
};

/** Pastel tints for challenges without one in content (picked from the id). */
export const FALLBACK_TINTS = ['#fde2e1', '#fdeccc', '#e6f6dd', '#dceefa', '#f6e3f0', '#fff5c9'];

export function cardTint(info: Pick<ChallengeInfo, 'id' | 'tint'>): string {
  if (info.tint) return info.tint;
  let h = 0;
  for (const c of info.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FALLBACK_TINTS[h % FALLBACK_TINTS.length]!;
}

export const trainerSprite = (sprite: string) => `/summit/sprites/trainers/${sprite}.png`;
export const monSprite = (speciesId: string) => `/summit/sprites/gen3/${speciesId}.png`;

/** Today's challenges first (flagship order), then by the next day each one is on. */
export function orderBattleCards(
  entries: readonly PlayerCatalogEntry[],
  today: string,
): Array<{ entry: PlayerCatalogEntry; info: ChallengeInfo | null; next: string | null }> {
  return entries
    .map((entry, i) => {
      const info = latestChallenge(entry.id);
      const onToday = isChallengeDay(entry.id, today);
      const next = onToday ? today : nextChallengeDay(entry.id, today);
      return { entry, info, next, onToday, i };
    })
    .sort(
      (a, b) =>
        Number(b.onToday) - Number(a.onToday) ||
        (a.next ?? '9999').localeCompare(b.next ?? '9999') ||
        a.i - b.i,
    )
    .map(({ entry, info, next }) => ({ entry, info, next }));
}
