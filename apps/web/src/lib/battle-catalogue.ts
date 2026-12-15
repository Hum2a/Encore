import { isChallengeDay, type ChallengeInfo } from '@encore/game-summit/challenges';
import { summitHasUnfinishedBattle } from '../games/summit/archive-marks.js';

export type BattleCatalogueQuickFilter = 'all' | 'playable-today' | 'unfinished';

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
  filters: {
    query: string;
    generation: string;
    series: string;
    region?: string;
    quick?: BattleCatalogueQuickFilter;
    today?: string;
    playRows?: ReadonlyArray<{ key: string; value: unknown }>;
    tier?: 'easy' | 'medium' | 'hard';
  },
): ChallengeInfo[] {
  const query = filters.query.trim().toLowerCase();
  const matched = challenges.filter((c) => {
    if (filters.generation !== 'all' && c.ruleset !== filters.generation) return false;
    if (filters.series !== 'all' && c.series !== filters.series) return false;
    if (filters.region && filters.region !== 'all' && battleRegion(c) !== filters.region) {
      return false;
    }
    if (
      query &&
      ![
        c.name,
        c.blurb,
        c.trainer.name,
        c.location.name,
        ...(c.gauntlet?.map((t) => t.name) ?? []),
      ].some((text) => text.toLowerCase().includes(query))
    ) {
      return false;
    }
    const quick = filters.quick ?? 'all';
    if (quick === 'playable-today') {
      if (!filters.today || !isChallengeDay(c.id, filters.today)) return false;
    }
    if (quick === 'unfinished') {
      if (!filters.playRows || !summitHasUnfinishedBattle(c.id, filters.playRows, filters.tier)) {
        return false;
      }
    }
    return true;
  });
  // Frozen content keeps every challenge version; the catalogue shows the latest only.
  const latest = new Map<string, ChallengeInfo>();
  for (const challenge of matched) {
    const prev = latest.get(challenge.id);
    if (!prev || challenge.version > prev.version) latest.set(challenge.id, challenge);
  }
  return [...latest.values()];
}

const CATALOGUE_FILTERS_KEY = 'encore:summit-battle-catalogue-filters';

export interface BattleCatalogueSavedFilters {
  query: string;
  generation: string;
  series: string;
  region: string;
  quick: BattleCatalogueQuickFilter;
}

export const BATTLE_CATALOGUE_FILTER_DEFAULTS: BattleCatalogueSavedFilters = {
  query: '',
  generation: 'all',
  series: 'all',
  region: 'all',
  quick: 'all',
};

export function loadBattleCatalogueFilters(): BattleCatalogueSavedFilters {
  try {
    const raw = localStorage.getItem(CATALOGUE_FILTERS_KEY);
    if (!raw) return { ...BATTLE_CATALOGUE_FILTER_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<BattleCatalogueSavedFilters>;
    return {
      query:
        typeof parsed.query === 'string' ? parsed.query : BATTLE_CATALOGUE_FILTER_DEFAULTS.query,
      generation:
        typeof parsed.generation === 'string'
          ? parsed.generation
          : BATTLE_CATALOGUE_FILTER_DEFAULTS.generation,
      series:
        typeof parsed.series === 'string' ? parsed.series : BATTLE_CATALOGUE_FILTER_DEFAULTS.series,
      region:
        typeof parsed.region === 'string' ? parsed.region : BATTLE_CATALOGUE_FILTER_DEFAULTS.region,
      quick:
        parsed.quick === 'playable-today' || parsed.quick === 'unfinished' || parsed.quick === 'all'
          ? parsed.quick
          : BATTLE_CATALOGUE_FILTER_DEFAULTS.quick,
    };
  } catch {
    return { ...BATTLE_CATALOGUE_FILTER_DEFAULTS };
  }
}

export function saveBattleCatalogueFilters(filters: BattleCatalogueSavedFilters): void {
  try {
    localStorage.setItem(CATALOGUE_FILTERS_KEY, JSON.stringify(filters));
  } catch {
    // Private mode or quota; filters still work for this session.
  }
}
