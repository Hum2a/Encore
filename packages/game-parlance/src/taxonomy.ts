import { CONTENT_V1 } from './content-v1.js';
import type {
  ParlanceFeedback,
  ParlancePlayState,
  Language,
  VisibleParlanceNode,
} from './types.js';

export const PARLANCE_NODES = CONTENT_V1;
const byId = new Map(PARLANCE_NODES.map((node) => [node.id, node]));
export function getParlanceNode(id: string) {
  const node = byId.get(id);
  if (!node) throw new Error(`Unknown Parlance node: ${id}`);
  return node;
}
export function nodeLineage(id: string): readonly string[] {
  const path: string[] = [];
  let next: string | null = id;
  while (next) {
    if (path.includes(next)) throw new Error('Cycle in Parlance content');
    path.unshift(next);
    next = getParlanceNode(next).parentId;
  }
  return path;
}
export const LANGUAGES: readonly Language[] = Object.freeze(
  PARLANCE_NODES.filter((node) => node.kind !== 'group').map(
    (node) =>
      Object.freeze({
        ...node,
        lineage: Object.freeze([...nodeLineage(node.id)]),
      }) as Language,
  ),
);
const languagesById = new Map(LANGUAGES.map((item) => [item.id, item]));
export function getLanguage(id: string): Language {
  const item = languagesById.get(id);
  if (!item) throw new Error(`Unknown Parlance language: ${id}`);
  return item;
}
export const PARLANCE_BAND_COUNTS = Object.freeze({
  easy: LANGUAGES.filter((item) => item.difficulty === 'easy').length,
  medium: LANGUAGES.filter((item) => item.difficulty === 'medium').length,
  hard: LANGUAGES.filter((item) => item.difficulty === 'hard').length,
});
// Preserve every script while allowing accent-insensitive Latin search.
export function normalizeLanguageName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
const searchIndex = LANGUAGES.map((item) => ({
  item,
  names: [item.name, item.id, ...item.aliases].map(normalizeLanguageName),
}));
export function searchLanguages(query: string, limit = 8): readonly Language[] {
  const text = normalizeLanguageName(query);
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
export function resolveLanguageName(query: string): Language | null {
  const text = normalizeLanguageName(query);
  const matches = searchIndex.filter((entry) => entry.names.includes(text));
  return matches.length === 1 ? matches[0]!.item : null;
}
export function compareLanguages(guessId: string, targetId: string): ParlanceFeedback {
  const guess = getLanguage(guessId);
  const target = getLanguage(targetId);
  let sharedNodeId = 'world-languages';
  for (let i = 0; i < Math.min(guess.lineage.length, target.lineage.length); i++) {
    if (guess.lineage[i] !== target.lineage[i]) break;
    sharedNodeId = guess.lineage[i]!;
  }
  return { languageId: guessId, sharedNodeId, correct: guessId === targetId };
}
export function revealedLineage(state: ParlancePlayState): readonly string[] {
  const target = getLanguage(state.puzzle.targetId);
  if (state.status !== 'playing') return target.lineage;
  const known = [
    'world-languages',
    ...state.hints,
    ...state.guesses.map((guess) => guess.sharedNodeId),
  ];
  const depth = Math.max(...known.map((id) => target.lineage.indexOf(id)));
  return target.lineage.slice(0, depth + 1);
}
export function visibleTree(state: ParlancePlayState): readonly VisibleParlanceNode[] {
  const shared = revealedLineage(state);
  const guessed = new Set(state.guesses.map((guess) => guess.languageId));
  const ids = new Set(shared);
  for (const guess of state.guesses)
    for (const id of getLanguage(guess.languageId).lineage) ids.add(id);
  return PARLANCE_NODES.filter((node) => ids.has(node.id)).map((node) => ({
    ...node,
    shared: shared.includes(node.id),
    guessed: guessed.has(node.id),
  }));
}
export function parseParlanceCatalogueToken(
  token: string,
): { difficulty: 'easy' | 'medium' | 'hard'; index: number; puzzleId: number } | null {
  const match = /^parlance-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(token);
  if (!match) return null;
  const difficulty = match[1] as 'easy' | 'medium' | 'hard';
  const index = Number(match[2]);
  if (index >= PARLANCE_BAND_COUNTS[difficulty]) return null;
  return {
    difficulty,
    index,
    puzzleId:
      index +
      1 +
      (difficulty === 'easy' ? 0 : PARLANCE_BAND_COUNTS.easy) +
      (difficulty === 'hard' ? PARLANCE_BAND_COUNTS.medium : 0),
  };
}
