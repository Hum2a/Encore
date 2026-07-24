import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { ANSWER_WORDS } from './dictionary/answer-words.js';
import { canonicalEdge, neighbors, toCell, wallKey } from './grid.js';
import { isUnique } from './solver.js';
import type { Cell, WallEdge, WeavePuzzle, WeaveSolution, WeaveWordPath } from './types.js';
import { GENERATOR_VERSION } from './types.js';

export const BAND_CONFIG: Record<
  Difficulty,
  { rows: number; cols: number; wallMin: number; wallMax: number; wordMin: number; wordMax: number }
> = {
  easy: { rows: 4, cols: 4, wallMin: 0, wallMax: 2, wordMin: 3, wordMax: 5 },
  medium: { rows: 5, cols: 5, wallMin: 1, wallMax: 4, wordMin: 4, wordMax: 6 },
  hard: { rows: 6, cols: 6, wallMin: 2, wallMax: 6, wordMin: 5, wordMax: 8 },
};

function wordsByLength(): Map<number, string[]> {
  const m = new Map<number, string[]>();
  for (const w of ANSWER_WORDS) {
    const list = m.get(w.length) ?? [];
    list.push(w);
    m.set(w.length, list);
  }
  return m;
}

const BY_LEN = wordsByLength();

function pickWordSet(
  rng: Rng,
  totalCells: number,
  wordMin: number,
  wordMax: number,
): string[] | null {
  for (let attempt = 0; attempt < 80; attempt++) {
    const targetCount = wordMin + Math.floor(rng.next() * (wordMax - wordMin + 1));
    const words: string[] = [];
    let remaining = totalCells;
    const used = new Set<string>();

    for (let i = 0; i < targetCount; i++) {
      const slotsLeft = targetCount - i;
      const maxLen = Math.min(7, remaining - (slotsLeft - 1) * 3);
      const minLen = Math.max(3, remaining - (slotsLeft - 1) * 7);
      if (minLen > maxLen) break;

      const candidates: string[] = [];
      for (let len = minLen; len <= maxLen; len++) {
        for (const w of BY_LEN.get(len) ?? []) {
          if (!used.has(w)) candidates.push(w);
        }
      }
      if (candidates.length === 0) break;
      const pick = candidates[Math.floor(rng.next() * candidates.length)]!;
      used.add(pick);
      words.push(pick);
      remaining -= pick.length;
    }

    if (words.length >= wordMin && remaining === 0) return words;
  }
  return null;
}

function placeWord(
  rng: Rng,
  rows: number,
  cols: number,
  word: string,
  free: Set<Cell>,
): Cell[] | null {
  const starts = [...free].filter(() => true);
  // Shuffle starts
  for (let i = starts.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [starts[i], starts[j]] = [starts[j]!, starts[i]!];
  }

  function dfs(path: Cell[]): boolean {
    if (path.length === word.length) return true;
    const head = path[path.length - 1]!;
    const opts = neighbors(head, rows, cols).filter((n) => free.has(n) && !path.includes(n));
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [opts[i], opts[j]] = [opts[j]!, opts[i]!];
    }
    for (const n of opts) {
      path.push(n);
      if (dfs(path)) return true;
      path.pop();
    }
    return false;
  }

  for (const start of starts) {
    const path = [start];
    if (dfs(path)) return path;
  }
  return null;
}

function placeAllWords(
  rng: Rng,
  rows: number,
  cols: number,
  words: string[],
): WeaveWordPath[] | null {
  const ordered = [...words].sort((a, b) => b.length - a.length);
  const free = new Set<Cell>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) free.add(toCell(r, c, cols));
  }
  const paths: WeaveWordPath[] = [];

  for (const word of ordered) {
    const path = placeWord(rng, rows, cols, word, free);
    if (!path) return null;
    for (const cell of path) free.delete(cell);
    paths.push({ word, path });
  }
  if (free.size !== 0) return null;
  return paths;
}

function buildLetters(rows: number, cols: number, paths: readonly WeaveWordPath[]): string {
  const cells = new Array<string>(rows * cols).fill('?');
  for (const { word, path } of paths) {
    for (let i = 0; i < path.length; i++) {
      cells[path[i]!] = word[i]!;
    }
  }
  return cells.join('');
}

function solutionEdges(paths: readonly WeaveWordPath[]): Set<string> {
  const s = new Set<string>();
  for (const { path } of paths) {
    for (let i = 1; i < path.length; i++) {
      s.add(wallKey(path[i - 1]!, path[i]!));
    }
  }
  return s;
}

function addWalls(
  rng: Rng,
  rows: number,
  cols: number,
  usedEdges: Set<string>,
  wallMin: number,
  wallMax: number,
): WallEdge[] {
  const candidates: WallEdge[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = toCell(r, c, cols);
      if (c + 1 < cols) {
        const e = canonicalEdge(cell, toCell(r, c + 1, cols));
        if (!usedEdges.has(wallKey(e.a, e.b))) candidates.push(e);
      }
      if (r + 1 < rows) {
        const e = canonicalEdge(cell, toCell(r + 1, c, cols));
        if (!usedEdges.has(wallKey(e.a, e.b))) candidates.push(e);
      }
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!];
  }
  const count = Math.min(
    candidates.length,
    wallMin + Math.floor(rng.next() * (wallMax - wallMin + 1)),
  );
  return candidates.slice(0, count);
}

export function generatePuzzle(
  opts: GenerateOptions,
  rng: Rng,
): Generated<WeavePuzzle, WeaveSolution> {
  const band = BAND_CONFIG[opts.difficulty];
  const { rows, cols } = band;
  const n = rows * cols;

  for (let attempt = 0; attempt < 120; attempt++) {
    const words = pickWordSet(rng, n, band.wordMin, band.wordMax);
    if (!words) continue;
    const paths = placeAllWords(rng, rows, cols, words);
    if (!paths) continue;
    const letters = buildLetters(rows, cols, paths);
    const usedEdges = solutionEdges(paths);
    const walls = addWalls(rng, rows, cols, usedEdges, band.wallMin, band.wallMax);
    const puzzle: WeavePuzzle = {
      rows,
      cols,
      letters,
      words: [...words].sort(),
      walls,
      version: GENERATOR_VERSION,
    };
    if (!isUnique(puzzle)) continue;
    return {
      puzzle,
      solution: { paths },
    };
  }

  throw new Error(`Weave generation failed for seed ${opts.seed}`);
}
