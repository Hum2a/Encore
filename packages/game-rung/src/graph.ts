import { RUNG_WORDS } from './dictionary/words.js';

export const WORD_SET: ReadonlySet<string> = new Set(RUNG_WORDS);

const adjacency = new Map<string, readonly string[]>();

function hamming(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n += 1;
  return n;
}

function buildAdjacency(): Map<string, readonly string[]> {
  if (adjacency.size > 0) return adjacency;
  const lists = new Map<string, string[]>();
  for (const word of RUNG_WORDS) lists.set(word, []);
  for (let i = 0; i < RUNG_WORDS.length; i++) {
    const a = RUNG_WORDS[i]!;
    for (let j = i + 1; j < RUNG_WORDS.length; j++) {
      const b = RUNG_WORDS[j]!;
      if (hamming(a, b) !== 1) continue;
      lists.get(a)!.push(b);
      lists.get(b)!.push(a);
    }
  }
  for (const [word, next] of lists) {
    next.sort();
    adjacency.set(word, next);
  }
  return adjacency;
}

export function neighbors(word: string): readonly string[] {
  return buildAdjacency().get(word) ?? [];
}

export function isRungWord(word: string): boolean {
  return WORD_SET.has(word);
}

export function letterDistance(a: string, b: string): number {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  return hamming(a, b);
}

const NODE_LIMIT = 25_000;

/** Simple paths with exactly `length` words (including both ends), capped. */
export function collectChains(start: string, end: string, length: number, cap: number): string[][] {
  if (!isRungWord(start) || !isRungWord(end) || start === end || length < 2) return [];
  const edges = length - 1;
  const found: string[][] = [];
  const path = [start];
  const seen = new Set<string>([start]);
  let nodes = 0;

  function dfs(node: string, left: number): void {
    if (found.length >= cap || nodes > NODE_LIMIT) return;
    nodes += 1;
    if (left === 0) {
      if (node === end) found.push([...path]);
      return;
    }
    for (const next of neighbors(node)) {
      if (seen.has(next)) continue;
      seen.add(next);
      path.push(next);
      dfs(next, left - 1);
      path.pop();
      seen.delete(next);
      if (found.length >= cap || nodes > NODE_LIMIT) return;
    }
  }

  dfs(start, edges);
  if (nodes > NODE_LIMIT && found.length < 2) return [path, path];
  return found;
}
