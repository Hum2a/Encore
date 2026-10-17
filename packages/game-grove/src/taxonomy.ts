import snapshot from './taxonomy-v1.json' with { type: 'json' };
import type { Plant, GuessFeedback, GrovePlayState, Taxon, VisibleTaxon } from './types.js';

export const TAXONOMY_SOURCE = {
  name: snapshot.source,
  url: snapshot.sourceUrl,
  license: snapshot.license,
  retrieved: snapshot.retrieved,
  datasetKey: snapshot.datasetKey,
} as const;
// The published snapshot and its order are part of the v1 generation contract.
export const PLANTS: readonly Plant[] = Object.freeze(
  snapshot.plants.map((plant) =>
    Object.freeze({
      ...plant,
      difficulty: plant.difficulty as Plant['difficulty'],
      aliases: Object.freeze([...plant.aliases]),
      lineage: Object.freeze([...plant.lineage]),
    }),
  ),
);
export const TAXA: readonly Taxon[] = Object.freeze(
  snapshot.nodes.map((node) =>
    Object.freeze({
      ...node,
      rank: node.rank as Taxon['rank'],
    }),
  ),
);
const plantById = new Map(PLANTS.map((plant) => [plant.id, plant]));
const taxonById = new Map(TAXA.map((taxon) => [taxon.id, taxon]));
export const GROVE_BAND_COUNTS = {
  easy: PLANTS.filter((plant) => plant.difficulty === 'easy').length,
  medium: PLANTS.filter((plant) => plant.difficulty === 'medium').length,
  hard: PLANTS.filter((plant) => plant.difficulty === 'hard').length,
} as const;
export function getPlant(id: string): Plant {
  const plant = plantById.get(id);
  if (!plant) throw new Error(`Unknown Grove plant: ${id}`);
  return plant;
}
export function getTaxon(id: string): Taxon {
  const taxon = taxonById.get(id);
  if (!taxon) throw new Error(`Unknown Grove taxon: ${id}`);
  return taxon;
}
export function normalizePlantName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const searchIndex = PLANTS.map((plant) => ({
  plant,
  names: [plant.name, plant.scientificName, ...plant.aliases].map(normalizePlantName),
}));
export function searchPlants(query: string, limit = 8): readonly Plant[] {
  const text = normalizePlantName(query);
  if (!text || !Number.isInteger(limit) || limit < 1) return [];
  return searchIndex
    .map((entry, index) => ({
      ...entry,
      index,
      score: entry.names.some((name) => name === text)
        ? 0
        : entry.names.some((name) => name.startsWith(text))
          ? 1
          : entry.names.some((name) => name.includes(text))
            ? 2
            : 3,
    }))
    .filter((entry) => entry.score < 3)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.plant);
}
export function resolvePlantName(query: string): Plant | null {
  const text = normalizePlantName(query);
  const matches = searchIndex.filter((entry) => entry.names.includes(text));
  return matches.length === 1 ? matches[0]!.plant : null;
}
export function comparePlants(guessId: string, targetId: string): GuessFeedback {
  const guess = getPlant(guessId);
  const target = getPlant(targetId);
  const shared = guess.lineage.filter((id) => target.lineage.includes(id));
  return {
    plantId: guessId,
    sharedTaxonId: shared[shared.length - 1]!,
    correct: guessId === targetId,
  };
}
export function revealedLineage(state: GrovePlayState): readonly string[] {
  const target = getPlant(state.puzzle.targetId);
  if (state.status !== 'playing') return target.lineage;
  const revealed = [
    target.lineage[0]!,
    ...state.hints,
    ...state.guesses.map((guess) => guess.sharedTaxonId),
  ];
  const depth = Math.max(...revealed.map((id) => target.lineage.indexOf(id)));
  return target.lineage.slice(0, depth + 1);
}
export function visibleTree(state: GrovePlayState): readonly VisibleTaxon[] {
  const shared = revealedLineage(state);
  const guessed = new Set(state.guesses.map((guess) => guess.plantId));
  const ids = new Set(shared);
  const external = new Map<string, Taxon>();
  for (const guess of state.guesses) {
    if (guess.witness) {
      let parentId: string | null = null;
      for (const [key, rank, name] of guess.witness.record[4]) {
        const id = String(key);
        ids.add(id);
        if (!taxonById.has(id))
          external.set(id, {
            id,
            name,
            rank: ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'][
              rank
            ] as Taxon['rank'],
            parentId,
          });
        parentId = id;
      }
    } else for (const id of getPlant(guess.plantId).lineage) ids.add(id);
  }
  // Snapshot order makes layout stable between clients.
  return [...TAXA.filter((taxon) => ids.has(taxon.id)), ...external.values()].map((taxon) => ({
    ...taxon,
    shared: shared.includes(taxon.id),
    guessed: guessed.has(taxon.id),
  }));
}
