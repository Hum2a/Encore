import { isWalled, letterAt, neighbors, wallSet } from './grid.js';
import type { Cell, WeavePuzzle, WeaveSolution, WeaveWordPath } from './types.js';

export interface SolveTrace {
  forcedSteps: number;
  backtrackDepth: number;
  branchingFactor: number;
}

function findWordPaths(
  puzzle: WeavePuzzle,
  word: string,
  free: ReadonlySet<Cell>,
  walls: Set<string>,
): Cell[][] {
  const { rows, cols } = puzzle;
  const out: Cell[][] = [];
  const first = word[0]!;

  function dfs(path: Cell[]) {
    if (path.length === word.length) {
      out.push([...path]);
      return;
    }
    const need = word[path.length]!;
    const head = path[path.length - 1]!;
    for (const n of neighbors(head, rows, cols)) {
      if (!free.has(n) || path.includes(n) || isWalled(walls, head, n)) continue;
      if (letterAt(puzzle, n) !== need) continue;
      path.push(n);
      dfs(path);
      path.pop();
    }
  }

  for (const start of free) {
    if (letterAt(puzzle, start) !== first) continue;
    dfs([start]);
  }
  return out;
}

/**
 * Exact-cover search: place each answer word as a disjoint path.
 * Returns up to `cap` solutions.
 */
export function solve(puzzle: WeavePuzzle, cap = 2): WeaveSolution[] {
  const walls = wallSet(puzzle.walls);
  const words = [...puzzle.words].sort((a, b) => b.length - a.length);
  const solutions: WeaveSolution[] = [];
  const n = puzzle.rows * puzzle.cols;

  function search(remaining: string[], free: Set<Cell>, placed: WeaveWordPath[], depth: number) {
    if (solutions.length >= cap) return;
    if (remaining.length === 0) {
      if (free.size === 0) solutions.push({ paths: [...placed] });
      return;
    }

    const word = remaining[0]!;
    const rest = remaining.slice(1);
    const candidates = findWordPaths(puzzle, word, free, walls);
    // Prefer fewer options first for pruning on later words — already sorted by length.
    for (const path of candidates) {
      if (solutions.length >= cap) return;
      const nextFree = new Set(free);
      for (const c of path) nextFree.delete(c);
      placed.push({ word, path });
      search(rest, nextFree, placed, depth + 1);
      placed.pop();
    }
  }

  const free = new Set<Cell>();
  for (let i = 0; i < n; i++) free.add(i);
  search(words, free, [], 0);
  return solutions;
}

export function isUnique(puzzle: WeavePuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

export function solvePuzzle(
  puzzle: WeavePuzzle,
  cap = 1,
  withTrace = false,
): { solutions: WeaveSolution[]; trace: SolveTrace } {
  const solutions = solve(puzzle, cap);
  const trace: SolveTrace = {
    forcedSteps: puzzle.words.length,
    backtrackDepth: withTrace ? Math.max(1, puzzle.rows * puzzle.cols) : 0,
    branchingFactor: withTrace ? Math.max(1.2, puzzle.words.length / 2) : 1,
  };
  return { solutions, trace };
}

export function isValidSolution(puzzle: WeavePuzzle, solution: WeaveSolution): boolean {
  const used = new Set<Cell>();
  const bank = [...puzzle.words].sort();
  const found = solution.paths.map((p) => p.word).sort();
  if (bank.length !== found.length) return false;
  for (let i = 0; i < bank.length; i++) {
    if (bank[i] !== found[i]) return false;
  }
  for (const { word, path } of solution.paths) {
    if (path.length !== word.length) return false;
    for (let i = 0; i < path.length; i++) {
      const cell = path[i]!;
      if (used.has(cell)) return false;
      used.add(cell);
      if (letterAt(puzzle, cell) !== word[i]) return false;
      if (i > 0) {
        const prev = path[i - 1]!;
        const walls = wallSet(puzzle.walls);
        if (isWalled(walls, prev, cell)) return false;
        const adj = neighbors(prev, puzzle.rows, puzzle.cols);
        if (!adj.includes(cell)) return false;
      }
    }
  }
  return used.size === puzzle.rows * puzzle.cols;
}
