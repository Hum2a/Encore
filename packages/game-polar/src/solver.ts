import type { Rng, SolveTrace } from '@encore/engine-core';
import { canPlace, cloneGrid, isLegalComplete } from './rules.js';
import type { PolarPuzzle, PolarSolution, PolarSize } from './types.js';

const NODE_LIMIT = 80_000;

function candidates(grid: readonly number[], cell: number, size: number): Array<1 | 2> {
  const out: Array<1 | 2> = [];
  if (canPlace(grid, cell, 1, size)) out.push(1);
  if (canPlace(grid, cell, 2, size)) out.push(2);
  return out;
}

function findBestEmpty(grid: readonly number[], size: number): number {
  const n = size * size;
  let best = -1;
  let bestLen = 3;
  for (let i = 0; i < n; i++) {
    if ((grid[i] ?? 0) !== 0) continue;
    const opts = candidates(grid, i, size).length;
    if (opts < bestLen) {
      bestLen = opts;
      best = i;
      if (opts <= 1) break;
    }
  }
  return best;
}

export function solveGrid(
  givens: readonly number[],
  size: number,
  cap = 2,
  withTrace = false,
): { solutions: number[][]; trace: SolveTrace; exhausted: boolean } {
  const grid = cloneGrid(givens);
  const solutions: number[][] = [];
  let forcedSteps = 0;
  let backtrackDepth = 0;
  let maxDepth = 0;
  let branchSum = 0;
  let branchCount = 0;
  let nodes = 0;
  let exhausted = false;

  function dfs(depth: number): boolean {
    if (solutions.length >= cap || exhausted) return true;
    nodes += 1;
    if (nodes > NODE_LIMIT) {
      exhausted = true;
      return true;
    }
    const cell = findBestEmpty(grid, size);
    if (cell < 0) {
      if (isLegalComplete(grid, size)) solutions.push(cloneGrid(grid));
      return solutions.length >= cap;
    }
    const opts = candidates(grid, cell, size);
    if (withTrace) {
      if (opts.length === 1) forcedSteps += 1;
      branchSum += opts.length;
      branchCount += 1;
      maxDepth = Math.max(maxDepth, depth);
    }
    if (opts.length === 0) {
      if (withTrace) backtrackDepth += 1;
      return false;
    }
    for (const value of opts) {
      grid[cell] = value;
      if (dfs(depth + 1)) {
        grid[cell] = 0;
        return true;
      }
      grid[cell] = 0;
    }
    if (withTrace) backtrackDepth += 1;
    return false;
  }

  dfs(0);
  return {
    solutions,
    exhausted,
    trace: {
      forcedSteps,
      backtrackDepth: Math.max(backtrackDepth, maxDepth),
      branchingFactor: branchCount === 0 ? 1 : Math.round(branchSum / branchCount),
    },
  };
}

export function solve(puzzle: PolarPuzzle, cap = 2): PolarSolution[] {
  return solveGrid(puzzle.givens, puzzle.size, cap).solutions.map((grid) => ({ grid }));
}

export function isUnique(puzzle: PolarPuzzle): boolean {
  const { solutions, exhausted } = solveGrid(puzzle.givens, puzzle.size, 2);
  return !exhausted && solutions.length === 1;
}

export function solvePuzzle(
  puzzle: PolarPuzzle,
  cap = 1,
  withTrace = false,
): { solutions: PolarSolution[]; trace: SolveTrace } {
  const { solutions, trace } = solveGrid(puzzle.givens, puzzle.size, cap, withTrace);
  return { solutions: solutions.map((grid) => ({ grid })), trace };
}

const ROW_CACHE = new Map<number, number[][]>();

function validRows(size: number): number[][] {
  const cached = ROW_CACHE.get(size);
  if (cached) return cached;
  const half = size / 2;
  const rows: number[][] = [];
  const row = new Array<number>(size).fill(0);

  function rec(pos: number, ones: number, twos: number): void {
    if (pos === size) {
      if (ones === half && twos === half) rows.push([...row]);
      return;
    }
    for (const value of [1, 2] as const) {
      if (value === 1 && ones >= half) continue;
      if (value === 2 && twos >= half) continue;
      if (pos >= 2 && row[pos - 1] === value && row[pos - 2] === value) continue;
      row[pos] = value;
      rec(pos + 1, ones + (value === 1 ? 1 : 0), twos + (value === 2 ? 1 : 0));
      row[pos] = 0;
    }
  }

  rec(0, 0, 0);
  ROW_CACHE.set(size, rows);
  return rows;
}

/** Seeded complete Polar grid. Rows are prefiltered; columns are checked while placing. */
export function fillComplete(size: PolarSize, rng: Rng): number[] {
  const rows = validRows(size);
  const half = size / 2;
  const grid = new Array<number>(size * size).fill(0);
  const colCount: [number[], number[]] = [
    new Array<number>(size).fill(0),
    new Array<number>(size).fill(0),
  ];
  const colPrev = new Array<number>(size).fill(0);
  const colRun = new Array<number>(size).fill(0);

  function fits(row: readonly number[]): boolean {
    for (let c = 0; c < size; c++) {
      const value = row[c]!;
      if (colCount[value - 1]![c]! >= half) return false;
      if (colPrev[c] === value && colRun[c]! >= 2) return false;
    }
    return true;
  }

  function placeRow(r: number, row: readonly number[]): void {
    for (let c = 0; c < size; c++) {
      const value = row[c]!;
      grid[r * size + c] = value;
      colCount[value - 1]![c]! += 1;
      if (colPrev[c] === value) colRun[c]! += 1;
      else {
        colPrev[c] = value;
        colRun[c] = 1;
      }
    }
  }

  function undoRow(r: number): void {
    for (let c = 0; c < size; c++) {
      const value = grid[r * size + c]!;
      colCount[value - 1]![c]! -= 1;
      grid[r * size + c] = 0;
    }
    for (let c = 0; c < size; c++) {
      let run = 0;
      let prev = 0;
      for (let rr = 0; rr < r; rr++) {
        const value = grid[rr * size + c]!;
        if (value === prev) run += 1;
        else {
          prev = value;
          run = 1;
        }
      }
      colPrev[c] = prev;
      colRun[c] = run;
    }
  }

  function dfs(r: number): boolean {
    if (r === size) return true;
    const order = rng.shuffle(rows);
    for (const row of order) {
      if (!fits(row)) continue;
      placeRow(r, row);
      if (dfs(r + 1)) return true;
      undoRow(r);
    }
    return false;
  }

  if (!dfs(0) || !isLegalComplete(grid, size)) {
    throw new Error('Polar fillComplete failed');
  }
  return grid;
}
