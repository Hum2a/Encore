/**
 * Node-only: wraps the FULL `@pkmn/sim` (learnsets included) for offline
 * content validation. Never import this from the module, registries, web
 * shell or generate worker.
 */
import { Dex, TeamValidator, type PokemonSet } from '@pkmn/sim';
import type { ContentDex, DexMove, DexNamed, DexSpecies } from '../compiler/compile.js';
import type { ParsedSet } from '../compiler/showdown-text.js';
import type { Ruleset } from '../registry/ruleset.js';
import { fillStats, GB_DEFAULT_EV, GB_DEFAULT_IV } from '../stat-calc.js';

interface DexEntry {
  exists: boolean;
  gen: number;
  isNonstandard: string | null;
  id: string;
  name: string;
}

function available(entry: DexEntry, generation: number): boolean {
  return entry.exists && entry.gen > 0 && entry.gen <= generation && !entry.isNonstandard;
}

export function toPokemonSet(set: ParsedSet, generation = 3): PokemonSet {
  // Gen 1-2: max DVs and stat experience by default, as the compiler stores them.
  const gb = generation <= 2;
  const out: PokemonSet = {
    name: set.name ?? set.species,
    species: set.species,
    item: set.item ?? '',
    ability: set.ability ?? '',
    moves: [...set.moves],
    nature: set.nature ?? '',
    gender: set.gender ?? '',
    evs: fillStats(set.evs, gb ? GB_DEFAULT_EV : 0),
    ivs: fillStats(set.ivs, gb ? GB_DEFAULT_IV : 31),
    level: set.level ?? 100,
  };
  if (set.shiny) out.shiny = true;
  if (set.happiness !== undefined) out.happiness = set.happiness;
  if (set.teraType !== undefined) out.teraType = set.teraType;
  return out;
}

/** Full-simulator dex and `TeamValidator` for one ruleset. */
export function createSimContentDex(ruleset: Ruleset): ContentDex {
  const dex = Dex.forGen(ruleset.generation);
  const validator = TeamValidator.get(ruleset.validatorFormat);
  const named = (entry: DexEntry): DexNamed | null =>
    available(entry, ruleset.generation) ? { id: entry.id, name: entry.name } : null;
  return {
    species(name) {
      const species = dex.species.get(name);
      if (!available(species, ruleset.generation)) return null;
      const out: DexSpecies = {
        id: species.id,
        name: species.name,
        types: [...species.types],
        baseStats: { ...species.baseStats },
      };
      if (species.maxHP !== undefined) out.maxHP = species.maxHP;
      return out;
    },
    move(name) {
      const move = dex.moves.get(name);
      if (!available(move, ruleset.generation)) return null;
      const out: DexMove = {
        id: move.id,
        name: move.name,
        type: move.type,
        category: move.category,
        basePower: move.basePower,
        accuracy: move.accuracy,
        pp: move.pp,
        priority: move.priority,
      };
      if (move.noPPBoosts) out.noPPBoosts = true;
      return out;
    },
    ability: (name) => named(dex.abilities.get(name)),
    item: (name) => named(dex.items.get(name)),
    validateTeam(sets) {
      return validator.validateTeam(sets.map((s) => toPokemonSet(s, ruleset.generation))) ?? [];
    },
  };
}
