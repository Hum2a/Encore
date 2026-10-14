import type { Rng } from '@encore/engine-core';
import type { CompiledSet, TeamStrategyConfig, TeamStrategyKind } from './schemas.js';

export interface TeamContext {
  /** Set ids that must not be picked (for example, the trainer's own team). */
  exclude?: ReadonlySet<string>;
}

/** Pure `(rng, pool, config, ctx) -> team`. Must draw randomness only from `rng`. */
export type TeamStrategy<K extends TeamStrategyKind = TeamStrategyKind> = (
  rng: Rng,
  pool: readonly CompiledSet[],
  config: Extract<TeamStrategyConfig, { kind: K }>,
  ctx?: TeamContext,
) => CompiledSet[];

export interface TeamStrategyEntry<K extends TeamStrategyKind = TeamStrategyKind> {
  kind: K;
  implemented: boolean;
  description: string;
  pick: TeamStrategy<K>;
}

/**
 * Weighted sampling without replacement plus species clause. Weights come
 * from the set's `# weight:` comment (default 1).
 */
export const randomN: TeamStrategy<'random-n'> = (rng, pool, config, ctx) => {
  const candidates = pool.filter((set) => !ctx?.exclude?.has(set.id));
  const team: CompiledSet[] = [];
  const species = new Set<string>();
  while (team.length < config.n) {
    const open = candidates.filter((set) => !species.has(set.speciesId));
    if (open.length === 0) {
      throw new Error(`Pool has only ${team.length} distinct species; random-n needs ${config.n}`);
    }
    const total = open.reduce((sum, set) => sum + set.weight, 0);
    let roll = rng.next() * total;
    let chosen = open[open.length - 1]!;
    for (const set of open) {
      roll -= set.weight;
      if (roll < 0) {
        chosen = set;
        break;
      }
    }
    team.push(chosen);
    species.add(chosen.speciesId);
  }
  return team;
};

/** Weighted pick of one set (weights from `# weight:`), or null when empty. */
function weighted(rng: Rng, sets: readonly CompiledSet[], weight = (s: CompiledSet) => s.weight) {
  if (sets.length === 0) return null;
  const total = sets.reduce((sum, set) => sum + weight(set), 0);
  let roll = rng.next() * total;
  for (const set of sets) {
    roll -= weight(set);
    if (roll < 0) return set;
  }
  return sets[sets.length - 1]!;
}

export const ROLES = ['physical', 'special', 'support'] as const;
export type Role = (typeof ROLES)[number];

/**
 * A set's role: an explicit `# tags:` role wins; otherwise two or more status
 * moves make it support, and the higher attacking stat decides the rest.
 */
export function roleOf(set: CompiledSet): Role {
  const tagged = ROLES.find((role) => set.tags.includes(role));
  if (tagged) return tagged;
  const status = set.moves.filter((m) => m.category === 'Status').length;
  if (status >= 2) return 'support';
  return set.stats.atk >= set.stats.spa ? 'physical' : 'special';
}

const DEFAULT_ROLES = ['physical', 'special', 'physical', 'special', 'support', 'any'];

/**
 * Roles in order (`physical`, `special`, `support`, `any` or a tag), then a
 * preference for sets that add attacking types the team does not have yet.
 * Species clause; a role with no candidate falls back to any set.
 */
export const roleBalanced: TeamStrategy<'role-balanced'> = (rng, pool, config, ctx) => {
  const roles = config.roles ?? DEFAULT_ROLES;
  const candidates = pool.filter((set) => !ctx?.exclude?.has(set.id));
  const team: CompiledSet[] = [];
  const species = new Set<string>();
  const covered = new Set<string>();
  for (let slot = 0; slot < config.n; slot++) {
    const role = roles[slot % roles.length] ?? 'any';
    const open = candidates.filter((set) => !species.has(set.speciesId));
    const fits = open.filter(
      (set) => role === 'any' || roleOf(set) === role || set.tags.includes(role),
    );
    const adds = (set: CompiledSet) =>
      new Set(
        set.moves.filter((m) => m.category !== 'Status' && !covered.has(m.type)).map((m) => m.type),
      ).size;
    const chosen = weighted(rng, fits.length ? fits : open, (set) => set.weight * (1 + adds(set)));
    if (!chosen) {
      throw new Error(
        `Pool has only ${team.length} distinct species; role-balanced needs ${config.n}`,
      );
    }
    team.push(chosen);
    species.add(chosen.speciesId);
    for (const move of chosen.moves) if (move.category !== 'Status') covered.add(move.type);
  }
  return team;
};

/** Sets matching a theme: a type, a `gen<N>` tag, or any tag. */
export function matchesTheme(
  set: CompiledSet,
  theme: Extract<TeamStrategyConfig, { kind: 'themed' }>['theme'],
): boolean {
  switch (theme.kind) {
    case 'type':
      return set.types.some((t) => t.toLowerCase() === theme.type.toLowerCase());
    case 'generation':
      return set.tags.includes(`gen${theme.gen}`);
    case 'tag':
      return set.tags.includes(theme.tag);
  }
}

/** `random-n` over the themed slice of the pool (monotype, single generation, tag days). */
export const themed: TeamStrategy<'themed'> = (rng, pool, config, ctx) => {
  const slice = pool.filter((set) => matchesTheme(set, config.theme));
  if (new Set(slice.map((s) => s.speciesId)).size < config.n) {
    throw new Error(
      `Theme ${JSON.stringify(config.theme)} has fewer than ${config.n} species in this pool`,
    );
  }
  return randomN(rng, slice, { kind: 'random-n', n: config.n }, ctx);
};

/** Event teams: the listed set ids, in order. */
export const fixed: TeamStrategy<'fixed'> = (_rng, pool, config) =>
  config.setIds.map((id) => {
    const set = pool.find((s) => s.id === id);
    if (!set) throw new Error(`Fixed team set "${id}" is not in the pool`);
    return set;
  });

/**
 * Draft days: the strategy returns the `offer` (distinct species, weighted);
 * the player keeps `pick` of them with a journaled `draft` move.
 */
export const draft: TeamStrategy<'draft'> = (rng, pool, config, ctx) => {
  if (config.pick > config.offer) throw new Error('A draft cannot keep more than it offers');
  return randomN(rng, pool, { kind: 'random-n', n: config.offer }, ctx);
};

const registry = new Map<TeamStrategyKind, TeamStrategyEntry>();

export function registerTeamStrategy<K extends TeamStrategyKind>(
  entry: TeamStrategyEntry<K>,
): void {
  registry.set(entry.kind, entry as unknown as TeamStrategyEntry);
}

registerTeamStrategy({
  kind: 'random-n',
  implemented: true,
  description: 'Pick n distinct species from the pool, weighted by set weight.',
  pick: randomN,
});
registerTeamStrategy({
  kind: 'role-balanced',
  implemented: true,
  description: 'Pick by roles (physical, special, support or tags), favouring new type coverage.',
  pick: roleBalanced,
});
registerTeamStrategy({
  kind: 'draft',
  implemented: true,
  description: 'Offer a larger set; the player drafts their team.',
  pick: draft,
});
registerTeamStrategy({
  kind: 'themed',
  implemented: true,
  description: 'Pick from a themed slice of the pool (type, generation tag or tag).',
  pick: themed,
});
registerTeamStrategy({
  kind: 'fixed',
  implemented: true,
  description: 'A fixed event team.',
  pick: fixed,
});

export function getTeamStrategy(kind: TeamStrategyKind): TeamStrategyEntry {
  const entry = registry.get(kind);
  if (!entry) throw new Error(`Unknown team strategy: ${kind}`);
  return entry;
}

export function listTeamStrategies(): TeamStrategyEntry[] {
  return [...registry.values()];
}

/** Run the configured strategy for a challenge. */
export function pickTeam(
  rng: Rng,
  pool: readonly CompiledSet[],
  config: TeamStrategyConfig,
  ctx?: TeamContext,
): CompiledSet[] {
  const entry = getTeamStrategy(config.kind) as TeamStrategyEntry<typeof config.kind>;
  return (entry.pick as TeamStrategy)(rng, pool, config, ctx);
}
