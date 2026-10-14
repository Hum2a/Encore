import { RULESET_IDS, type RulesetId } from './refs.js';

export type { RulesetId };

/**
 * Gen 1-3 decide physical/special by the move's type; Gen 4+ store the
 * category on each move.
 */
export type CategorySplit = 'by-type' | 'per-move';

/** Types whose damaging moves are physical under the Gen 1-3 split. */
export const PHYSICAL_TYPES_BY_TYPE_SPLIT: readonly string[] = [
  'Normal',
  'Fighting',
  'Flying',
  'Poison',
  'Ground',
  'Rock',
  'Bug',
  'Ghost',
  'Steel',
];

export interface Ruleset {
  id: RulesetId;
  generation: number;
  name: string;
  /** Showdown format id; modifiers are appended by `buildFormat`. */
  formatId: string;
  /** Format string the offline content compiler validates sets against. */
  validatorFormat: string;
  categorySplit: CategorySplit;
  /** Where the type chart comes from (the simulator's per-generation data mod). */
  typeChart: { source: 'pkmn-sim'; mod: RulesetId };
  /** Default `@pkmn/img` sprite style for this generation. */
  spriteGen: string;
}

const SPRITE_GEN: Record<RulesetId, string> = {
  gen1: 'gen1',
  gen2: 'gen2',
  gen3: 'gen3',
  gen4: 'gen4',
  gen5: 'gen5',
  gen6: 'dex',
  gen7: 'dex',
  gen8: 'dex',
  gen9: 'dex',
};

function makeRuleset(id: RulesetId): Ruleset {
  const generation = Number(id.slice(3));
  return {
    id,
    generation,
    name: `Generation ${generation} singles`,
    formatId: `${id}customgame`,
    validatorFormat: `${id}customgame@@@Obtainable`,
    categorySplit: generation <= 3 ? 'by-type' : 'per-move',
    typeChart: { source: 'pkmn-sim', mod: id },
    spriteGen: SPRITE_GEN[id],
  };
}

export const RULESETS: Readonly<Record<RulesetId, Ruleset>> = Object.fromEntries(
  RULESET_IDS.map((id) => [id, makeRuleset(id)]),
) as Record<RulesetId, Ruleset>;

export function getRuleset(id: string): Ruleset {
  const ruleset = (RULESETS as Record<string, Ruleset | undefined>)[id];
  if (!ruleset) throw new Error(`Unknown ruleset: ${id}`);
  return ruleset;
}

export function listRulesets(): Ruleset[] {
  return RULESET_IDS.map((id) => RULESETS[id]);
}

/** Display/battle category of a move under a ruleset's category split. */
export function moveCategory(
  ruleset: Ruleset,
  move: { type: string; category: 'Physical' | 'Special' | 'Status' },
): 'Physical' | 'Special' | 'Status' {
  if (move.category === 'Status' || ruleset.categorySplit === 'per-move') return move.category;
  return PHYSICAL_TYPES_BY_TYPE_SPLIT.includes(move.type) ? 'Physical' : 'Special';
}
