import { aiSeedFrom, ENGINE_VERSION, showdownSeedFrom } from '@encore/battle-engine';
import { makeRng } from '@encore/engine-core';
import { summitContent, type ContentRegistry } from './registry/content.js';
import type {
  CompiledSet,
  FrozenChallenge,
  FrozenPool,
  FrozenTrainer,
  ModifierConfig,
} from './registry/schemas.js';
import { PUZZLE_VERSION, type SummitPuzzle } from './types.js';

/**
 * Sandbox / Free battle (S11): any 1-6 sets from a published pool against any
 * published trainer, with chosen modifiers. Never recorded or ranked. It runs
 * on a synthetic `summit-sandbox@1` challenge layered over the frozen content, so
 * the reducer, worker setup and battle UI are the same as the dailies.
 */
export const SANDBOX_CHALLENGE_ID = 'summit-sandbox';

export interface SandboxConfig {
  /** `"gen3-classic@1"`. */
  pool: string;
  setIds: string[];
  /** `"red@1"`. */
  trainer: string;
  modifiers: ModifierConfig[];
  lead: number;
  /** Battle and AI randomness (a fresh token per battle). */
  seed: string;
  /**
   * Hand-built or imported sets for this pool's generation, ids `custom-*`.
   * They join the chosen pool for this battle only and are picked through
   * `setIds` like any pool set.
   */
  custom?: CompiledSet[];
}

/** The manual set builder uses the sprite-limited Gen 3 data. */
export const CUSTOM_SET_RULESET = 'gen3';

/** Toggleable modifiers offered in the builder (weather and levels stay with challenges). */
export const SANDBOX_MODIFIERS: ReadonlyArray<{ kind: ModifierConfig['kind']; label: string }> = [
  { kind: 'itemClause', label: 'Item clause' },
  { kind: 'sleepClause', label: 'Sleep clause' },
  { kind: 'speciesClause', label: 'Species clause' },
  { kind: 'inverse', label: 'Inverse battle' },
];

const ref = (a: { id: string; version: number }) => `${a.id}@${a.version}`;

/** Published pools and trainers, latest version of each id. */
export function sandboxCatalog(content: ContentRegistry = summitContent): {
  pools: FrozenPool[];
  trainers: FrozenTrainer[];
} {
  const latest = <T extends { id: string; version: number }>(items: T[]): T[] => {
    const byId = new Map<string, T>();
    for (const item of items) {
      if ((byId.get(item.id)?.version ?? 0) < item.version) byId.set(item.id, item);
    }
    return [...byId.values()];
  };
  return { pools: latest(content.list('pool')), trainers: latest(content.list('trainer')) };
}

/** Why a config cannot be played, or null. */
export function sandboxProblem(
  config: SandboxConfig,
  base: ContentRegistry = summitContent,
): string | null {
  let pool: FrozenPool;
  let trainer: FrozenTrainer;
  try {
    pool = base.get('pool', config.pool);
    trainer = base.get('trainer', config.trainer);
  } catch {
    return 'unknown pool or trainer';
  }
  if (trainer.ruleset !== pool.ruleset) return 'the trainer uses a different ruleset';
  const ids = config.setIds;
  if (ids.length < 1 || ids.length > 6) return 'pick 1 to 6 Pokémon';
  if (new Set(ids).size !== ids.length) return 'each Pokémon can be picked once';
  const custom = config.custom ?? [];
  if (custom.some((set) => !set.id.startsWith('custom-'))) return 'bad custom set id';
  const poolIds = new Set(pool.sets.map((s) => s.id));
  if (
    new Set(custom.map((s) => s.id)).size !== custom.length ||
    custom.some((s) => poolIds.has(s.id))
  ) {
    return 'duplicate custom set';
  }
  const known = new Set([...pool.sets, ...custom].map((s) => s.id));
  if (!ids.every((id) => known.has(id))) return 'a pick is not in this pool';
  if (!Number.isInteger(config.lead) || config.lead < 0 || config.lead >= ids.length) {
    return 'the lead must be one of your picks';
  }
  const allowed = new Set(SANDBOX_MODIFIERS.map((m) => m.kind));
  if (!config.modifiers.every((m) => allowed.has(m.kind))) return 'unknown modifier';
  if (!config.seed) return 'missing seed';
  return null;
}

/** The synthetic challenge for a config (location borrowed from a published challenge). */
function sandboxChallenge(config: SandboxConfig, base: ContentRegistry): FrozenChallenge {
  const pool = base.get('pool', config.pool);
  const trainer = base.get('trainer', config.trainer);
  const home = base.list('challenge')[0];
  if (!home) throw new Error('No published Summit challenge');
  return {
    kind: 'challenge',
    id: SANDBOX_CHALLENGE_ID,
    version: 1,
    name: `Free battle against ${trainer.name}`,
    ruleset: pool.ruleset,
    trainer: { id: trainer.id, version: trainer.version },
    location: home.location,
    pool: { id: pool.id, version: pool.version },
    teamStrategy: { kind: 'random-n', n: config.setIds.length },
    level: home.level,
    teamSize: config.setIds.length,
    modifiers: config.modifiers.map((m) => ({ ...m })),
    schedule: home.schedule,
    hash: `sandbox:${ref(pool)}:${ref(trainer)}`,
  };
}

/** `base` plus the sandbox challenge; everything else is the frozen content. */
export function sandboxContent(
  config: SandboxConfig,
  base: ContentRegistry = summitContent,
): ContentRegistry {
  const challenge = sandboxChallenge(config, base);
  const isSandbox = (r: string | { id: string }) =>
    (typeof r === 'string' ? r.split('@')[0] : r.id) === SANDBOX_CHALLENGE_ID;
  // Custom sets join the chosen pool for this battle only.
  const pool = base.get('pool', config.pool);
  const withCustom: FrozenPool = config.custom?.length
    ? { ...pool, sets: [...pool.sets, ...config.custom] }
    : pool;
  const isPool = (r: string | { id: string; version?: number }) =>
    typeof r === 'string' ? r === ref(pool) : r.id === pool.id && r.version === pool.version;
  return {
    list: (kind) =>
      (kind === 'challenge' ? [...base.list('challenge'), challenge] : base.list(kind)) as never,
    get: (kind, r) =>
      (kind === 'challenge' && isSandbox(r)
        ? challenge
        : kind === 'pool' && isPool(r)
          ? withCustom
          : base.get(kind, r)) as never,
    latest: (kind, id) =>
      (kind === 'challenge' && id === SANDBOX_CHALLENGE_ID
        ? challenge
        : base.latest(kind, id)) as never,
    challengesOn: (date) => base.challengesOn(date),
    challengeOn: (id, date) =>
      id === SANDBOX_CHALLENGE_ID ? challenge : base.challengeOn(id, date),
  };
}

/** A playable puzzle for a valid config (throws otherwise). */
export function sandboxPuzzle(
  config: SandboxConfig,
  base: ContentRegistry = summitContent,
): SummitPuzzle {
  const problem = sandboxProblem(config, base);
  if (problem) throw new Error(problem);
  const challenge = sandboxChallenge(config, base);
  const rng = makeRng(`sandbox:${config.seed}`);
  return {
    version: PUZZLE_VERSION,
    challengeId: SANDBOX_CHALLENGE_ID,
    contentVersion: 1,
    rulesetId: challenge.ruleset,
    modifiers: challenge.modifiers,
    engineVersion: ENGINE_VERSION,
    teamSetIds: [...config.setIds],
    defaultLead: config.lead,
    battleSeed: showdownSeedFrom(rng.fork('battle')),
    aiSeed: aiSeedFrom(rng.fork('ai')),
  };
}
