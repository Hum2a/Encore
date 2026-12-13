/**
 * Pure legality checks for a hand-built set. The Gen 3 sandbox snapshot is
 * loaded by `legality.ts`; the admin builder passes a per-ruleset snapshot.
 */
import type { RulesetId } from './registry/refs.js';
import { moveCategory, RULESETS } from './registry/ruleset.js';
import type { CompiledMove, CompiledSet } from './registry/schemas.js';
import { toId } from './ids.js';
import { exportSet, parseShowdownText, type ParsedSet } from './compiler/showdown-text.js';
import {
  baseStatTotal,
  calcStats,
  fillStats,
  GB_DEFAULT_EV,
  GB_DEFAULT_IV,
  isNature,
  STAT_IDS,
  type StatTable,
} from './stat-calc.js';

/** `[id, name, type, category, power, accuracy (0 = never misses), max PP, priority]` */
export type MoveRow = [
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
export type SpeciesRow = [string, string, string[], number[], number[], number[]];

export interface LegalityData {
  v: 1;
  ruleset: RulesetId;
  moves: MoveRow[];
  items: Array<[string, string]>;
  abilities: Array<[string, string]>;
  species: SpeciesRow[];
}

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

export function legalityGeneration(data: LegalityData): number {
  return Number(data.ruleset.slice(3));
}

/** Every species the builder offers, by name. */
export function legalSpecies(data: LegalityData): LegalSpecies[] {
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
export function legalItems(data: LegalityData): Array<{ id: string; name: string }> {
  return data.items
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface CustomSetInput {
  species: string;
  ability: string;
  item: string | null;
  nature: string;
  level?: number;
  evs: StatTable;
  ivs: StatTable;
  moves: string[];
}

export const EV_TOTAL_LIMIT = 510;

const NO_ABILITY = { id: 'noability', name: 'No Ability' } as const;

function genLabel(generation: number): string {
  return `Gen ${generation}`;
}

/** Readable problems with a hand-built set (empty when it is legal). */
export function customSetProblems(input: CustomSetInput, data: LegalityData): string[] {
  const problems: string[] = [];
  const generation = legalityGeneration(data);
  const gb = generation <= 2;
  const species = data.species.find((s) => s[0] === input.species);
  if (!species) return ['Pick a Pokémon.'];
  const name = species[1];
  const abilityIds = species[4].map((i) => data.abilities[i]![0]);
  if (gb) {
    if (input.ability) problems.push(`Abilities do not exist in ${genLabel(generation)}.`);
  } else if (!abilityIds.includes(input.ability)) {
    problems.push(`${name} cannot have that ability.`);
  }
  if (input.item !== null && !data.items.some(([id]) => id === input.item)) {
    problems.push(`That item is not available in ${genLabel(generation)}.`);
  }
  if (gb) {
    if (input.nature) problems.push(`Natures do not exist in ${genLabel(generation)}.`);
  } else if (!isNature(input.nature)) {
    problems.push('Pick a nature.');
  }
  if (
    input.level !== undefined &&
    (!Number.isInteger(input.level) || input.level < 1 || input.level > 100)
  ) {
    problems.push('Level must be 1-100.');
  }
  const maxEv = generation <= 5 ? 255 : 252;
  let total = 0;
  for (const stat of STAT_IDS) {
    const ev = input.evs[stat];
    const iv = input.ivs[stat];
    if (!Number.isInteger(ev) || ev < 0 || ev > maxEv)
      problems.push(`${stat} EVs must be 0-${maxEv}.`);
    if (!Number.isInteger(iv) || iv < 0 || iv > 31) problems.push(`${stat} IVs must be 0-31.`);
    if (gb && Number.isInteger(iv) && iv % 2 !== 0) {
      problems.push(`${stat} IVs must be even in ${genLabel(generation)}.`);
    }
    total += Number.isFinite(ev) ? ev : 0;
  }
  if (!gb && total > EV_TOTAL_LIMIT)
    problems.push(`EVs add up to ${total}; the most is ${EV_TOTAL_LIMIT}.`);
  if (input.moves.length < 1 || input.moves.length > 4) problems.push('Pick 1 to 4 moves.');
  if (new Set(input.moves).size !== input.moves.length)
    problems.push('Each move can be picked once.');
  const learnable = new Set(species[5].map((i) => data.moves[i]![0]));
  for (const move of input.moves) {
    if (!learnable.has(move)) {
      const label = data.moves.find((m) => m[0] === move)?.[1] ?? move;
      problems.push(`${name} cannot learn ${label} in ${genLabel(generation)}.`);
    }
  }
  return problems;
}

/**
 * The compiled set for a legal input (throws otherwise). Stats and move data
 * match what the content compiler produces for the same set.
 */
export function buildCustomSet(input: CustomSetInput, id: string, data: LegalityData): CompiledSet {
  const problems = customSetProblems(input, data);
  if (problems.length) throw new Error(problems.join(' '));
  const ruleset = RULESETS[data.ruleset];
  const generation = ruleset.generation;
  const gb = generation <= 2;
  const species = data.species.find((s) => s[0] === input.species)!;
  const foundAbility = data.abilities.find(([aid]) => aid === input.ability);
  const ability = gb ? NO_ABILITY : { id: foundAbility![0], name: foundAbility![1] };
  const item = input.item === null ? null : data.items.find(([iid]) => iid === input.item)!;
  const baseStats = stats(species[3]);
  const level = input.level ?? 100;
  const nature = gb
    ? 'Serious'
    : input.nature[0]!.toUpperCase() + input.nature.slice(1).toLowerCase();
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
    ability,
    nature,
    level,
    evs: { ...input.evs },
    ivs: { ...input.ivs },
    baseStats,
    bst: baseStatTotal(baseStats),
    stats: calcStats(generation, {
      base: baseStats,
      ivs: input.ivs,
      evs: input.evs,
      level,
      nature,
      ...(species[0] === 'shedinja' ? { fixedHp: 1 } : {}),
    }),
    moves,
    tags: ['custom'],
    weight: 1,
  };
}

export interface CustomSetMeta {
  id?: string;
  tags?: string[];
  weight?: number;
}

/** Showdown export for a legal hand-built set. Gen 1-2 omit ability and nature. */
export function customSetShowdown(
  input: CustomSetInput,
  data: LegalityData,
  meta: CustomSetMeta = {},
): string {
  const problems = customSetProblems(input, data);
  if (problems.length) throw new Error(problems.join(' '));
  const generation = legalityGeneration(data);
  const gb = generation <= 2;
  const species = data.species.find((s) => s[0] === input.species)!;
  const item = input.item === null ? undefined : data.items.find(([iid]) => iid === input.item)![1];
  const ability = gb ? undefined : data.abilities.find(([aid]) => aid === input.ability)![1];
  const nature = gb
    ? undefined
    : input.nature[0]!.toUpperCase() + input.nature.slice(1).toLowerCase();
  const evs: Partial<StatTable> = {};
  for (const stat of STAT_IDS)
    if (input.evs[stat] !== (gb ? GB_DEFAULT_EV : 0)) evs[stat] = input.evs[stat];
  const ivs: Partial<StatTable> = {};
  for (const stat of STAT_IDS)
    if (input.ivs[stat] !== (gb ? GB_DEFAULT_IV : 31)) ivs[stat] = input.ivs[stat];
  const moves = input.moves.map((mid) => data.moves.find((m) => m[0] === mid)![1]);
  const parsed: ParsedSet = {
    line: 1,
    tags: meta.tags ?? [],
    weight: meta.weight ?? 1,
    species: species[1],
    evs,
    ivs,
    moves,
  };
  if (meta.id?.trim()) parsed.id = meta.id.trim();
  if (item !== undefined) parsed.item = item;
  if (ability !== undefined) parsed.ability = ability;
  if (input.level !== undefined && input.level !== 100) parsed.level = input.level;
  if (nature !== undefined) parsed.nature = nature;
  return exportSet(parsed);
}

function namedId(
  rows: ReadonlyArray<readonly [string, string, ...unknown[]]>,
  label: string,
): string | null {
  const id = toId(label);
  const hit = rows.find(([rowId, name]) => rowId === id || toId(name) === id);
  return hit ? hit[0] : null;
}

export interface ImportedSetReview {
  species: string;
  showdown: string;
  problems: string[];
}

/**
 * Parse one or more Showdown blocks and check each against a ruleset snapshot.
 * A parse failure is one review row whose problems explain the text.
 */
export function reviewImportedSets(text: string, data: LegalityData): ImportedSetReview[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [{ species: 'Import', showdown: '', problems: ['Paste at least one Showdown set.'] }];
  }
  let parsed;
  try {
    parsed = parseShowdownText(
      `# id: probe | ruleset: ${data.ruleset} | version: 1\n\n${trimmed}\n`,
      'import.txt',
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not read this team.';
    return [{ species: 'Import', showdown: trimmed, problems: [message] }];
  }
  if (!parsed.sets.length) {
    return [
      { species: 'Import', showdown: trimmed, problems: ['Paste at least one Showdown set.'] },
    ];
  }
  return parsed.sets.map((set) => {
    const { species, showdown, problems } = resolveImportedSet(set, data);
    return { species, showdown, problems };
  });
}

export function resolveImportedSet(
  set: ParsedSet,
  data: LegalityData,
): ImportedSetReview & { input?: CustomSetInput } {
  const generation = legalityGeneration(data);
  const gb = generation <= 2;
  const label = genLabel(generation);
  const problems: string[] = [];
  const species = data.species.find(
    (row) => row[0] === toId(set.species) || toId(row[1]) === toId(set.species),
  );
  if (!species) {
    return {
      species: set.species,
      showdown: exportSet({ ...set, tags: [], weight: 1 }),
      problems: [`${set.species} is not in the ${label} dex.`],
    };
  }

  let item: string | null = null;
  if (set.item !== undefined) {
    item = namedId(data.items, set.item);
    if (item === null) problems.push(`That item is not available in ${label}.`);
  }

  let ability = '';
  if (gb) {
    if (set.ability) problems.push(`Abilities do not exist in ${label}.`);
    if (set.nature) problems.push(`Natures do not exist in ${label}.`);
  } else if (!set.ability) {
    const abilities = [...new Set(species[4].map((i) => data.abilities[i]![0]))];
    if (abilities.length === 1) ability = abilities[0]!;
    else problems.push(`Choose an ability for ${species[1]}.`);
  } else {
    ability = namedId(data.abilities, set.ability) ?? '';
    if (!ability || !species[4].some((index) => data.abilities[index]![0] === ability)) {
      problems.push(`${species[1]} cannot have that ability.`);
    }
  }

  const moveIds: string[] = [];
  const hiddenPowerTypes = [
    'fighting',
    'flying',
    'poison',
    'ground',
    'rock',
    'bug',
    'ghost',
    'steel',
    'fire',
    'water',
    'grass',
    'electric',
    'psychic',
    'ice',
    'dragon',
    'dark',
  ];
  let hiddenPowerType: number | undefined;
  for (const move of set.moves) {
    const typedPower = /^hiddenpower([a-z]+)$/.exec(toId(move));
    const type = typedPower ? hiddenPowerTypes.indexOf(typedPower[1]!) : -1;
    const typed = generation >= 2 && generation <= 7 && type >= 0;
    const id = namedId(data.moves, typed ? 'Hidden Power' : move);
    if (typed) hiddenPowerType = type;
    if (!id || !species[5].some((index) => data.moves[index]![0] === id)) {
      problems.push(`${species[1]} cannot learn ${move} in ${label}.`);
    }
    if (id) moveIds.push(id);
  }

  const ivDefault = gb ? GB_DEFAULT_IV : 31;
  const ivs = { ...set.ivs };
  if (hiddenPowerType !== undefined && generation === 2) {
    // Gen 2 uses the low two bits of the Attack and Defence DVs (even IVs divided by two).
    for (const [stat, lowBits] of [
      ['atk', Math.floor(hiddenPowerType / 4)],
      ['def', hiddenPowerType % 4],
    ] as const) {
      if (ivs[stat] === undefined) ivs[stat] = (12 + lowBits) * 2;
      else if (
        (ivs[stat] / 2) % 4 !== lowBits &&
        !problems.includes('The IV spread does not match the Hidden Power type.')
      ) {
        problems.push('The IV spread does not match the Hidden Power type.');
      }
    }
  } else if (hiddenPowerType !== undefined) {
    // Hidden Power's type uses IV parity in HP/Atk/Def/Spe/SpA/SpD order.
    // Fill omitted IVs only; never silently replace an explicit spread.
    const order = ['hp', 'atk', 'def', 'spe', 'spa', 'spd'] as const;
    let found = false;
    for (let mask = 63; mask >= 0; mask--) {
      if (Math.floor((mask * 15) / 63) !== hiddenPowerType) continue;
      if (
        order.some((stat, bit) => ivs[stat] !== undefined && ivs[stat]! % 2 !== ((mask >> bit) & 1))
      )
        continue;
      order.forEach((stat, bit) => {
        ivs[stat] ??= 30 + ((mask >> bit) & 1);
      });
      found = true;
      break;
    }
    if (!found) problems.push('The IV spread does not match the Hidden Power type.');
  }
  const resolved =
    (set.item === undefined || item !== null) &&
    moveIds.length === set.moves.length &&
    (gb || Boolean(ability));
  if (resolved) {
    const input: CustomSetInput = {
      species: species[0],
      ability: gb ? '' : ability,
      item,
      nature: gb ? '' : (set.nature ?? 'Serious'),
      level: set.level ?? 100,
      evs: fillStats(set.evs, gb ? GB_DEFAULT_EV : 0),
      ivs: fillStats(ivs, ivDefault),
      moves: moveIds,
    };
    for (const problem of customSetProblems(input, data)) {
      if (!problems.includes(problem)) problems.push(problem);
    }
    if (!problems.length) {
      const normalized = { ...set, tags: [], weight: 1, species: species[1], ivs };
      if (!gb) {
        normalized.ability = data.abilities.find(([id]) => id === ability)![1];
        normalized.nature = input.nature;
      }
      return { species: species[1], showdown: exportSet(normalized), problems, input };
    }
  }

  return {
    species: species[1],
    showdown: exportSet({ ...set, tags: [], weight: 1, species: species[1] }),
    problems,
  };
}
