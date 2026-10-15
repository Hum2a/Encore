import type { BattleSet } from '@encore/battle-engine';
import { FROZEN_CONTENT } from '#summit-content';
import { parseContentRef, type ContentRef } from './refs.js';
import { activeChallenges, resolveChallenge } from './schedule.js';
import type {
  CompiledSet,
  FrozenArtifact,
  FrozenChallenge,
  FrozenLocation,
  FrozenPool,
  FrozenTrainer,
} from './schemas.js';

type ByKind = {
  pool: FrozenPool;
  trainer: FrozenTrainer;
  location: FrozenLocation;
  challenge: FrozenChallenge;
};

export interface ContentRegistry {
  list<K extends keyof ByKind>(kind: K): ByKind[K][];
  /** Exact pinned version (`"red@1"` or `{ id, version }`); throws if absent. */
  get<K extends keyof ByKind>(kind: K, ref: string | ContentRef): ByKind[K];
  /** Highest frozen version of an id, or null. */
  latest<K extends keyof ByKind>(kind: K, id: string): ByKind[K] | null;
  /** Challenges live on a UTC date (one version per challenge id). */
  challengesOn(isoDate: string): FrozenChallenge[];
  /** The version of a challenge live on a UTC date, or null. */
  challengeOn(id: string, isoDate: string): FrozenChallenge | null;
}

const KINDS = new Set(['pool', 'trainer', 'location', 'challenge']);

/**
 * Cheap structural check. Frozen files are fully schema-validated by the
 * compiler and by tests; the runtime skips zod to keep it out of bundles.
 */
function asArtifact(value: unknown): FrozenArtifact {
  const a = value as Record<string, unknown> | null;
  if (
    !a ||
    typeof a !== 'object' ||
    !KINDS.has(a.kind as string) ||
    typeof a.id !== 'string' ||
    !Number.isInteger(a.version) ||
    typeof a.hash !== 'string'
  ) {
    throw new Error('Corrupt Summit content snapshot');
  }
  return value as FrozenArtifact;
}

/** Registry over frozen snapshots, checked on first use. */
export function createContentRegistry(frozen: readonly unknown[]): ContentRegistry {
  let artifacts: FrozenArtifact[] | null = null;
  const all = () => {
    // Browser loaders append frozen versions; refresh an already-used registry.
    if (!artifacts || artifacts.length !== frozen.length) artifacts = frozen.map(asArtifact);
    return artifacts;
  };

  const registry: ContentRegistry = {
    list(kind) {
      return all()
        .filter((a) => a.kind === kind)
        .sort((a, b) => (a.id === b.id ? a.version - b.version : a.id < b.id ? -1 : 1)) as never;
    },
    get(kind, ref) {
      const { id, version } = typeof ref === 'string' ? parseContentRef(ref) : ref;
      const found = all().find((a) => a.kind === kind && a.id === id && a.version === version);
      if (!found) throw new Error(`Summit ${kind} ${id}@${version} is not frozen`);
      return found as never;
    },
    latest(kind, id) {
      const versions = registry.list(kind).filter((a) => a.id === id);
      return versions[versions.length - 1] ?? null;
    },
    challengesOn(isoDate) {
      return activeChallenges(isoDate, registry.list('challenge'));
    },
    challengeOn(id, isoDate) {
      return resolveChallenge(id, isoDate, registry.list('challenge'));
    },
  };
  return registry;
}

/** Frozen content shipped with this build. */
export const summitContent: ContentRegistry = /* @__PURE__ */ createContentRegistry(FROZEN_CONTENT);

/** Engine input for a compiled set (no simulator import). */
export function toBattleSet(set: CompiledSet): BattleSet {
  const out: BattleSet = {
    species: set.species,
    moves: set.moves.map((m) => m.name),
    ability: set.ability.name,
    nature: set.nature,
    level: set.level,
    evs: { ...set.evs },
    ivs: { ...set.ivs },
  };
  if (set.item) out.item = set.item.name;
  if (set.name !== undefined) out.name = set.name;
  if (set.gender !== undefined) out.gender = set.gender;
  if (set.shiny) out.shiny = true;
  return out;
}
