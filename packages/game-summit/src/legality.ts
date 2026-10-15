/**
 * Custom set builder (v2, section 9 #10): Gen 3 legality data for the
 * sandbox, plus a pure validator that compiles a hand-built set exactly the
 * way the content compiler would. Loaded on demand through
 * `@encore/game-summit/legality` (its own lazy chunk and size budget); never
 * re-exported from the main barrel.
 *
 * Legality is checked per move (learnable in Gen 3 by the species or its
 * pre-evolutions, including event-only moves); event-exclusive combinations
 * are not modelled. Species are those with mirrored Gen 3 sprites.
 */
import LEGALITY from './generated/legality-gen3.json' with { type: 'json' };
import { moveCategory, RULESETS } from './registry/ruleset.js';
import type { CompiledMove, CompiledSet } from './registry/schemas.js';
import { baseStatTotal, calcStats, isNature, STAT_IDS, type StatTable } from './stat-calc.js';

/** `[id, name, type, category, power, accuracy (0 = never misses), max PP, priority]` */
type MoveRow = [
  string,
  string,
  string,
  'Physical' | 'Special' | 'Status',
  number,
  number,
  number,
  number,
];
/** `[id, name, types, base stats (hp atk def spa spd spe), ability indices, move indices]` */
type SpeciesRow = [string, string, string[], number[], number[], number[]];

export interface LegalityData {
  v: 1;
  ruleset: 'gen3';
  moves: MoveRow[];
  items: Array<[string, string]>;
  abilities: Array<[string, string]>;
  species: SpeciesRow[];
}

export const LEGALITY_GEN3 = LEGALITY as unknown as LegalityData;

export interface LegalSpecies {
  id: string;
  name: string;
  types: string[];
  baseStats: StatTable;
  abilities: Array<{ id: string; name: string }>;
  moves: Array<{ id: string; name: string; type: string }>;
}

const stats = (row: number[]): StatTable => ({
  hp: row[0]!,
  atk: row[1]!,
  def: row[2]!,
  spa: row[3]!,
  spd: row[4]!,
  spe: row[5]!,
});

/** Every species the builder offers, by name. */
export function legalSpecies(data: LegalityData = LEGALITY_GEN3): LegalSpecies[] {
  return data.species
    .map(([id, name, types, base, abilities, moves]) => ({
      id,
      name,
      types,
      baseStats: stats(base),
      abilities: abilities.map((i) => ({ id: data.abilities[i]![0], name: data.abilities[i]![1] })),
      moves: moves
        .map((i) => data.moves[i]!)
        .map(([mid, mname, type]) => ({ id: mid, name: mname, type }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Held items the builder offers. */
export function legalItems(
  data: LegalityData = LEGALITY_GEN3,
): Array<{ id: string; name: string }> {
  return data.items
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface CustomSetInput {
  species: string;
  ability: string;
  item: string | null;
  nature: string;
  evs: StatTable;
  ivs: StatTable;
  moves: string[];
}

export const EV_TOTAL_LIMIT = 510;

/** Readable problems with a hand-built set (empty when it is legal). */
export function customSetProblems(
  input: CustomSetInput,
  data: LegalityData = LEGALITY_GEN3,
): string[] {
  const problems: string[] = [];
  const species = data.species.find((s) => s[0] === input.species);
  if (!species) return ['Pick a Pokémon.'];
  const name = species[1];
  const abilityIds = species[4].map((i) => data.abilities[i]![0]);
  if (!abilityIds.includes(input.ability)) problems.push(`${name} cannot have that ability.`);
  if (input.item !== null && !data.items.some(([id]) => id === input.item)) {
    problems.push('That item is not available in Gen 3.');
  }
  if (!isNature(input.nature)) problems.push('Pick a nature.');
  let total = 0;
  for (const stat of STAT_IDS) {
    const ev = input.evs[stat];
    const iv = input.ivs[stat];
    if (!Number.isInteger(ev) || ev < 0 || ev > 252) problems.push(`${stat} EVs must be 0-252.`);
    if (!Number.isInteger(iv) || iv < 0 || iv > 31) problems.push(`${stat} IVs must be 0-31.`);
    total += Number.isFinite(ev) ? ev : 0;
  }
  if (total > EV_TOTAL_LIMIT)
    problems.push(`EVs add up to ${total}; the most is ${EV_TOTAL_LIMIT}.`);
  if (input.moves.length < 1 || input.moves.length > 4) problems.push('Pick 1 to 4 moves.');
  if (new Set(input.moves).size !== input.moves.length)
    problems.push('Each move can be picked once.');
  const learnable = new Set(species[5].map((i) => data.moves[i]![0]));
  for (const move of input.moves) {
    if (!learnable.has(move)) {
      const label = data.moves.find((m) => m[0] === move)?.[1] ?? move;
      problems.push(`${name} cannot learn ${label} in Gen 3.`);
    }
  }
  return problems;
}

/**
 * The compiled set for a legal input (throws otherwise). Stats and move data
 * match what the content compiler produces for the same set.
 */
export function buildCustomSet(
  input: CustomSetInput,
  id: string,
  data: LegalityData = LEGALITY_GEN3,
): CompiledSet {
  const problems = customSetProblems(input, data);
  if (problems.length) throw new Error(problems.join(' '));
  const ruleset = RULESETS.gen3;
  const species = data.species.find((s) => s[0] === input.species)!;
  const ability = data.abilities.find(([aid]) => aid === input.ability)!;
  const item = input.item === null ? null : data.items.find(([iid]) => iid === input.item)!;
  const baseStats = stats(species[3]);
  const nature = input.nature[0]!.toUpperCase() + input.nature.slice(1).toLowerCase();
  const moves: CompiledMove[] = input.moves.map((mid) => {
    const [moveId, name, type, category, power, accuracy, pp, priority] = data.moves.find(
      (m) => m[0] === mid,
    )!;
    return {
      id: moveId,
      name,
      type,
      category: moveCategory(ruleset, { type, category }),
      power,
      accuracy: accuracy === 0 ? true : accuracy,
      pp,
      priority,
    };
  });
  return {
    id,
    species: species[1],
    speciesId: species[0],
    types: [...species[2]],
    item: item ? { id: item[0], name: item[1] } : null,
    ability: { id: ability[0], name: ability[1] },
    nature,
    level: 100,
    evs: { ...input.evs },
    ivs: { ...input.ivs },
    baseStats,
    bst: baseStatTotal(baseStats),
    stats: calcStats(3, { base: baseStats, ivs: input.ivs, evs: input.evs, level: 100, nature }),
    moves,
    tags: ['custom'],
    weight: 1,
  };
}
