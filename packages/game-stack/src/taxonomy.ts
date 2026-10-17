import { CONTENT_V1 } from './content-v1.js';
import type { StackFeedback, StackPlayState, Technology, VisibleStackNode } from './types.js';

export const STACK_NODES = CONTENT_V1;
const byId = new Map(STACK_NODES.map((node) => [node.id, node]));
export function getStackNode(id: string) {
  const node = byId.get(id);
  if (!node) throw new Error(`Unknown Stack node: ${id}`);
  return node;
}
export function nodeLineage(id: string): readonly string[] {
  const path: string[] = [];
  let next: string | null = id;
  while (next) {
    if (path.includes(next)) throw new Error('Cycle in Stack content');
    path.unshift(next);
    next = getStackNode(next).parentId;
  }
  return path;
}
export const TECHNOLOGIES: readonly Technology[] = Object.freeze(
  STACK_NODES.filter((node) => node.kind !== 'group').map(
    (node) =>
      Object.freeze({
        ...node,
        lineage: Object.freeze([...nodeLineage(node.id)]),
      }) as Technology,
  ),
);
const technologiesById = new Map(TECHNOLOGIES.map((item) => [item.id, item]));
export function getTechnology(id: string): Technology {
  const item = technologiesById.get(id);
  if (!item) throw new Error(`Unknown Stack technology: ${id}`);
  return item;
}
export const STACK_BAND_COUNTS = Object.freeze({
  easy: TECHNOLOGIES.filter((item) => item.difficulty === 'easy').length,
  medium: TECHNOLOGIES.filter((item) => item.difficulty === 'medium').length,
  hard: TECHNOLOGIES.filter((item) => item.difficulty === 'hard').length,
});
// Preserve meaningful punctuation: C, C++ and C# must never collide.
export function normalizeTechnologyName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}
const searchIndex = TECHNOLOGIES.map((item) => ({
  item,
  names: [item.name, item.id, ...item.aliases].map(normalizeTechnologyName),
}));
export function searchTechnologies(query: string, limit = 8): readonly Technology[] {
  const text = normalizeTechnologyName(query);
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
    .map((entry) => entry.item);
}
export function resolveTechnologyName(query: string): Technology | null {
  const text = normalizeTechnologyName(query);
  const matches = searchIndex.filter((entry) => entry.names.includes(text));
  return matches.length === 1 ? matches[0]!.item : null;
}
export function compareTechnologies(guessId: string, targetId: string): StackFeedback {
  const guess = getTechnology(guessId);
  const target = getTechnology(targetId);
  let sharedNodeId = 'software';
  for (let i = 0; i < Math.min(guess.lineage.length, target.lineage.length); i++) {
    if (guess.lineage[i] !== target.lineage[i]) break;
    sharedNodeId = guess.lineage[i]!;
  }
  return { technologyId: guessId, sharedNodeId, correct: guessId === targetId };
}
export function revealedLineage(state: StackPlayState): readonly string[] {
  const target = getTechnology(state.puzzle.targetId);
  if (state.status !== 'playing') return target.lineage;
  const known = ['software', ...state.hints, ...state.guesses.map((guess) => guess.sharedNodeId)];
  const depth = Math.max(...known.map((id) => target.lineage.indexOf(id)));
  return target.lineage.slice(0, depth + 1);
}
export function visibleTree(state: StackPlayState): readonly VisibleStackNode[] {
  const shared = revealedLineage(state);
  const guessed = new Set(state.guesses.map((guess) => guess.technologyId));
  const ids = new Set(shared);
  for (const guess of state.guesses)
    for (const id of getTechnology(guess.technologyId).lineage) ids.add(id);
  return STACK_NODES.filter((node) => ids.has(node.id)).map((node) => ({
    ...node,
    shared: shared.includes(node.id),
    guessed: guessed.has(node.id),
  }));
}
export function parseStackCatalogueToken(
  token: string,
): { difficulty: 'easy' | 'medium' | 'hard'; index: number; puzzleId: number } | null {
  const match = /^stack-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(token);
  if (!match) return null;
  const difficulty = match[1] as 'easy' | 'medium' | 'hard';
  const index = Number(match[2]);
  if (index >= STACK_BAND_COUNTS[difficulty]) return null;
  return {
    difficulty,
    index,
    puzzleId:
      index +
      1 +
      (difficulty === 'easy' ? 0 : STACK_BAND_COUNTS.easy) +
      (difficulty === 'hard' ? STACK_BAND_COUNTS.medium : 0),
  };
}
