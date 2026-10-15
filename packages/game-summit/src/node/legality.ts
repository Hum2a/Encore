/**
 * Node-only: `npm run summit:legality`. Builds `src/generated/legality-gen3.json`
 * for the sandbox custom set builder from the FULL `@pkmn/sim` dex
 * (learnsets included). Species are limited to those with mirrored Gen 3
 * sprites; a move is legal when the species or a pre-evolution learns it from
 * a Gen 3 source (level, TM, tutor, egg or event).
 */
import { Dex } from '@pkmn/sim';
import type { LegalityData } from '../legality.js';
import { moveCategory, RULESETS } from '../registry/ruleset.js';
import type { SpriteManifest } from '../sprites.js';

interface DexEntry {
  exists: boolean;
  gen: number;
  isNonstandard: string | null;
}
const usable = (entry: DexEntry) =>
  entry.exists && entry.gen > 0 && entry.gen <= 3 && !entry.isNonstandard;

export function buildLegalityData(sprites: SpriteManifest): LegalityData {
  const dex = Dex.mod('gen3');
  const ruleset = RULESETS.gen3;
  const learnsets = dex.data.Learnsets as Record<string, { learnset?: Record<string, string[]> }>;
  const moveIndex = new Map<string, number>();
  const abilityIndex = new Map<string, number>();
  const data: LegalityData = {
    v: 1,
    ruleset: 'gen3',
    moves: [],
    items: [],
    abilities: [],
    species: [],
  };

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

  const speciesIds = Object.keys(sprites)
    .filter((id) => sprites[id]?.gen3)
    .sort();
  for (const id of speciesIds) {
    const species = dex.species.get(id);
    if (!usable(species)) continue;
    const learnable = new Set<string>();
    for (let current = species; current?.exists; current = dex.species.get(current.prevo ?? '')) {
      const learnset = learnsets[current.id]?.learnset ?? {};
      for (const [move, sources] of Object.entries(learnset)) {
        if (sources.some((source) => source.startsWith('3'))) learnable.add(move);
      }
      if (!current.prevo) break;
    }
    const moves = [...learnable]
      .sort()
      .map(moveRef)
      .filter((i): i is number => i !== null);
    if (!moves.length) continue;
    const abilities = Object.values(species.abilities)
      .filter((name): name is string => Boolean(name) && usable(dex.abilities.get(name as string)))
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
