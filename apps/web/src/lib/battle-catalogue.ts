import type { ChallengeInfo } from '@encore/game-summit/challenges';

const REGIONS: Record<string, string> = {
  red: 'Kanto',
  blue: 'Kanto',
  giovanni: 'Kanto',
  lorelei: 'Kanto',
  bruno: 'Kanto',
  agatha: 'Kanto',
  lance: 'Johto',
  karen: 'Johto',
  joey: 'Johto',
  steven: 'Hoenn',
  wallace: 'Hoenn',
  cynthia: 'Sinnoh',
  iris: 'Unova',
  diantha: 'Kalos',
  kukui: 'Alola',
  leon: 'Galar',
  nemona: 'Paldea',
};
export const BATTLE_REGIONS = [
  'Kanto',
  'Johto',
  'Hoenn',
  'Sinnoh',
  'Unova',
  'Kalos',
  'Alola',
  'Galar',
  'Paldea',
];
export const battleRegion = (challenge: ChallengeInfo) => REGIONS[challenge.trainer.id] ?? 'Other';

export function filterBattleChallenges(
  challenges: readonly ChallengeInfo[],
  filters: { query: string; generation: string; series: string; region?: string },
): ChallengeInfo[] {
  const query = filters.query.trim().toLowerCase();
  return challenges.filter(
    (c) =>
      (filters.generation === 'all' || c.ruleset === filters.generation) &&
      (filters.series === 'all' || c.series === filters.series) &&
      (!filters.region || filters.region === 'all' || battleRegion(c) === filters.region) &&
      [
        c.name,
        c.blurb,
        c.trainer.name,
        c.location.name,
        ...(c.gauntlet?.map((t) => t.name) ?? []),
      ].some((text) => text.toLowerCase().includes(query)),
  );
}
