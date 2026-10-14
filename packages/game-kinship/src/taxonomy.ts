import snapshot from './taxonomy-v1.json' with { type: 'json' };
import type { Animal, GuessFeedback, KinshipPlayState, Taxon, VisibleTaxon } from './types.js';

export const TAXONOMY_SOURCE = {
  name: snapshot.source,
  url: snapshot.sourceUrl,
  license: snapshot.license,
  retrieved: snapshot.retrieved,
  datasetKey: snapshot.datasetKey,
} as const;
// The published snapshot and its order are part of the v1 generation contract.
export const ANIMALS: readonly Animal[] = Object.freeze(
  snapshot.animals.map((animal) =>
    Object.freeze({
      ...animal,
      difficulty: animal.difficulty as Animal['difficulty'],
      aliases: Object.freeze([...animal.aliases]),
      lineage: Object.freeze([...animal.lineage]),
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
const animalById = new Map(ANIMALS.map((animal) => [animal.id, animal]));
const taxonById = new Map(TAXA.map((taxon) => [taxon.id, taxon]));
export const KINSHIP_BAND_COUNTS = {
  easy: ANIMALS.filter((animal) => animal.difficulty === 'easy').length,
  medium: ANIMALS.filter((animal) => animal.difficulty === 'medium').length,
  hard: ANIMALS.filter((animal) => animal.difficulty === 'hard').length,
} as const;
export function getAnimal(id: string): Animal {
  const animal = animalById.get(id);
  if (!animal) throw new Error(`Unknown Kinship animal: ${id}`);
  return animal;
}
export function getTaxon(id: string): Taxon {
  const taxon = taxonById.get(id);
  if (!taxon) throw new Error(`Unknown Kinship taxon: ${id}`);
  return taxon;
}
export function normalizeAnimalName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const searchIndex = ANIMALS.map((animal) => ({
  animal,
  names: [animal.name, animal.scientificName, ...animal.aliases].map(normalizeAnimalName),
}));
export function searchAnimals(query: string, limit = 8): readonly Animal[] {
  const text = normalizeAnimalName(query);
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
    .map((entry) => entry.animal);
}
export function resolveAnimalName(query: string): Animal | null {
  const text = normalizeAnimalName(query);
  const matches = searchIndex.filter((entry) => entry.names.includes(text));
  return matches.length === 1 ? matches[0]!.animal : null;
}
export function compareAnimals(guessId: string, targetId: string): GuessFeedback {
  const guess = getAnimal(guessId);
  const target = getAnimal(targetId);
  const shared = guess.lineage.filter((id) => target.lineage.includes(id));
  return {
    animalId: guessId,
    sharedTaxonId: shared[shared.length - 1]!,
    correct: guessId === targetId,
  };
}
export function revealedLineage(state: KinshipPlayState): readonly string[] {
  const target = getAnimal(state.puzzle.targetId);
  if (state.status !== 'playing') return target.lineage;
  const revealed = [
    target.lineage[0]!,
    ...state.hints,
    ...state.guesses.map((guess) => guess.sharedTaxonId),
  ];
  const depth = Math.max(...revealed.map((id) => target.lineage.indexOf(id)));
  return target.lineage.slice(0, depth + 1);
}
export function visibleTree(state: KinshipPlayState): readonly VisibleTaxon[] {
  const shared = revealedLineage(state);
  const guessed = new Set(state.guesses.map((guess) => guess.animalId));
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
    } else for (const id of getAnimal(guess.animalId).lineage) ids.add(id);
  }
  // Snapshot order makes layout stable between clients.
  return [...TAXA.filter((taxon) => ids.has(taxon.id)), ...external.values()].map((taxon) => ({
    ...taxon,
    shared: shared.includes(taxon.id),
    guessed: guessed.has(taxon.id),
  }));
}
