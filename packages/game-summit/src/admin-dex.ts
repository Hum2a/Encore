import { summitContent, type ContentRegistry } from './registry/content.js';
import type { FrozenChallenge, FrozenPool } from './registry/schemas.js';

export interface SummitDexPoolSummary {
  id: string;
  version: number;
  name: string;
  ruleset: string;
  setCount: number;
  challenges: string[];
}

export interface SummitDexSetEntry {
  poolId: string;
  poolVersion: number;
  poolRef: string;
  ruleset: string;
  setId: string;
  species: string;
  speciesId: string;
  types: string[];
  item: string | null;
  ability: string;
  nature: string;
  level: number;
  bst: number;
  tags: string[];
  weight: number;
  moves: string[];
  challenges: string[];
}

export interface SummitDexCatalog {
  pools: SummitDexPoolSummary[];
  sets: SummitDexSetEntry[];
}

function challengesForPool(
  challenges: readonly FrozenChallenge[],
  poolId: string,
  version: number,
): string[] {
  return challenges
    .filter((c) => c.pool.id === poolId && c.pool.version === version)
    .map((c) => c.id)
    .sort();
}

function poolSummary(
  pool: FrozenPool,
  challenges: readonly FrozenChallenge[],
): SummitDexPoolSummary {
  return {
    id: pool.id,
    version: pool.version,
    name: pool.name,
    ruleset: pool.ruleset,
    setCount: pool.sets.length,
    challenges: challengesForPool(challenges, pool.id, pool.version),
  };
}

function setEntry(
  pool: FrozenPool,
  set: FrozenPool['sets'][number],
  challenges: readonly FrozenChallenge[],
): SummitDexSetEntry {
  return {
    poolId: pool.id,
    poolVersion: pool.version,
    poolRef: `${pool.id}@${pool.version}`,
    ruleset: pool.ruleset,
    setId: set.id,
    species: set.species,
    speciesId: set.speciesId,
    types: [...set.types],
    item: set.item?.name ?? null,
    ability: set.ability.name,
    nature: set.nature,
    level: set.level,
    bst: set.bst,
    tags: [...set.tags],
    weight: set.weight,
    moves: set.moves.map((m) => m.name),
    challenges: challengesForPool(challenges, pool.id, pool.version),
  };
}

/** Flat catalog of every frozen pool set for staff dex browsing. */
export function buildSummitDex(content: ContentRegistry = summitContent): SummitDexCatalog {
  const challenges = content.list('challenge');
  const pools = content.list('pool');
  const summaries = pools.map((p) => poolSummary(p, challenges));
  const sets: SummitDexSetEntry[] = [];
  for (const pool of pools) {
    for (const set of pool.sets) sets.push(setEntry(pool, set, challenges));
  }
  sets.sort((a, b) => {
    if (a.species !== b.species) return a.species < b.species ? -1 : 1;
    if (a.poolId !== b.poolId) return a.poolId < b.poolId ? -1 : 1;
    return a.poolVersion - b.poolVersion;
  });
  return { pools: summaries, sets };
}
