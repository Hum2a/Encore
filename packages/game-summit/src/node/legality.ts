/**
 * Node-only: `npm run summit:legality`.
 *
 * `buildLegalityData` writes the sandbox `legality-gen3.json`: species with
 * mirrored Gen 3 sprites, their Gen 3 abilities and learnable moves, and Gen 3
 * items.
 *
 * `buildAdminLegalityData` writes one full-dex snapshot per ruleset for the
 * staff set builder. A move is legal when the species or a pre-evolution
 * learns it from a source in that generation (level, TM, tutor, egg or event).
 */
import { Dex } from '@pkmn/sim';
import type { LegalityData } from '../legality-check.js';
import type { RulesetId } from '../registry/refs.js';
import { moveCategory, RULESETS } from '../registry/ruleset.js';
import type { SpriteManifest } from '../sprites.js';

interface DexEntry {
  exists: boolean;
  gen: number;
  isNonstandard: string | null;
}

export function buildLegalityData(sprites: SpriteManifest): LegalityData {
  const speciesIds = Object.keys(sprites)
    .filter((id) => sprites[id]?.gen3)
    .sort();
  return buildRulesetLegality('gen3', speciesIds);
}

/** Every standard species in the ruleset, including those without sprites yet. */
export function buildAdminLegalityData(rulesetId: RulesetId): LegalityData {
  const dex = Dex.mod(rulesetId);
  const generation = RULESETS[rulesetId].generation;
  const speciesIds = [
    ...new Set(
      dex.species
        .all()
        .filter(
          (species) =>
            species.exists &&
            species.num > 0 &&
            species.gen > 0 &&
            species.gen <= generation &&
            !species.isNonstandard,
        )
        .map((species) => species.id),
    ),
  ].sort();
  return buildRulesetLegality(rulesetId, speciesIds);
}

function buildRulesetLegality(rulesetId: RulesetId, speciesIds: readonly string[]): LegalityData {
  const dex = Dex.mod(rulesetId);
  const ruleset = RULESETS[rulesetId];
  const generation = ruleset.generation;
  const genPrefix = String(generation);
  const learnsets = dex.data.Learnsets as Record<string, { learnset?: Record<string, string[]> }>;
  const moveIndex = new Map<string, number>();
  const abilityIndex = new Map<string, number>();
  const data: LegalityData = {
    v: 1,
    ruleset: rulesetId,
    moves: [],
    items: [],
    abilities: [],
    species: [],
  };
  const usable = (entry: DexEntry) =>
    entry.exists && entry.gen > 0 && entry.gen <= generation && !entry.isNonstandard;

  const moveRef = (id: string): number | null => {
    const known = moveIndex.get(id);
    if (known !== undefined) return known;
    const move = dex.moves.get(id);
    if (!usable(move) || move.id === 'struggle') return null;
    data.moves.push([
      move.id,
      move.name,
      move.type,
      moveCategory(ruleset, move),
      move.basePower,
      move.accuracy === true ? 0 : move.accuracy,
      move.noPPBoosts ? move.pp : Math.floor((move.pp * 8) / 5),
      move.priority,
    ]);
    moveIndex.set(move.id, data.moves.length - 1);
    return data.moves.length - 1;
  };
  const abilityRef = (name: string): number => {
    const ability = dex.abilities.get(name);
    const known = abilityIndex.get(ability.id);
    if (known !== undefined) return known;
    data.abilities.push([ability.id, ability.name]);
    abilityIndex.set(ability.id, data.abilities.length - 1);
    return data.abilities.length - 1;
  };

  for (const id of speciesIds) {
    const species = dex.species.get(id);
    if (!usable(species)) continue;
    const learnable = new Set<string>();
    for (let current = species; current?.exists; current = dex.species.get(current.prevo ?? '')) {
      const learnset = learnsets[current.id]?.learnset ?? {};
      for (const [move, sources] of Object.entries(learnset)) {
        if (sources.some((source) => source.startsWith(genPrefix))) learnable.add(move);
      }
      if (!current.prevo) break;
    }
    const moves = [...learnable]
      .sort()
      .map(moveRef)
      .filter((i): i is number => i !== null);
    if (!moves.length) continue;
    const abilities = Object.values(species.abilities)
      .filter((name): name is string => Boolean(name) && usable(dex.abilities.get(name)))
      .map(abilityRef);
    data.species.push([
      species.id,
      species.name,
      [...species.types],
      [
        species.baseStats.hp,
        species.baseStats.atk,
        species.baseStats.def,
        species.baseStats.spa,
        species.baseStats.spd,
        species.baseStats.spe,
      ],
      abilities,
      moves,
    ]);
  }
  data.items = dex.items
    .all()
    .filter((item) => usable(item))
    .map((item) => [item.id, item.name] as [string, string])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return data;
}
