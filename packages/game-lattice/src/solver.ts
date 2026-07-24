import type { Rng } from '@encore/engine-core';
import type { SolveTrace } from '@encore/engine-core';
import { canPlace, cloneGrid, emptyGrid, fromCell, toCell } from './grid.js';
import { CELL_COUNT, SIZE, type LatticePuzzle, type LatticeSolution } from './types.js';

function candidates(grid: readonly number[], cell: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= SIZE; d++) {
    if (canPlace(grid, cell, d)) out.push(d);
  }
  return out;
}

function findBestEmpty(grid: readonly number[]): number {
  let best = -1;
  let bestLen = SIZE + 1;
  for (let i = 0; i < CELL_COUNT; i++) {
    if ((grid[i] ?? 0) !== 0) continue;
    const n = candidates(grid, i).length;
    if (n < bestLen) {
      bestLen = n;
      best = i;
      if (n <= 1) break;
    }
  }
  return best;
}

/**
 * Count solutions up to `cap`. Optionally accumulate a crude solve trace.
 */
export function solveGrid(
  givens: readonly number[],
  cap = 2,
  withTrace = false,
  rng?: Rng,
): { solutions: number[][]; trace: SolveTrace } {
  const grid = cloneGrid(givens);
  const solutions: number[][] = [];
  let forcedSteps = 0;
  let backtrackDepth = 0;
  let maxDepth = 0;
  let branchSum = 0;
  let branchCount = 0;

  function dfs(depth: number): boolean {
    if (solutions.length >= cap) return true;
    const cell = findBestEmpty(grid);
    if (cell < 0) {
      solutions.push(cloneGrid(grid));
      return solutions.length >= cap;
    }
    let opts = candidates(grid, cell);
    if (rng) opts = rng.shuffle(opts);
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
    for (const d of opts) {
      grid[cell] = d;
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
    trace: {
      forcedSteps,
      backtrackDepth,
      branchingFactor: branchCount === 0 ? 1 : Math.round(branchSum / branchCount),
    },
  };
}

export function solve(puzzle: LatticePuzzle, cap = 2): LatticeSolution[] {
  return solveGrid(puzzle.givens, cap).solutions.map((grid) => ({ grid }));
}

export function isUnique(puzzle: LatticePuzzle): boolean {
  return solveGrid(puzzle.givens, 2).solutions.length === 1;
}

export function solvePuzzle(
  puzzle: LatticePuzzle,
  cap = 1,
  withTrace = false,
): { solutions: LatticeSolution[]; trace: SolveTrace } {
  const { solutions, trace } = solveGrid(puzzle.givens, cap, withTrace);
  return { solutions: solutions.map((grid) => ({ grid })), trace };
}

/** Build a complete filled grid with seeded backtracking. */
export function fillComplete(rng: Rng): number[] {
  const grid = emptyGrid();
  const order = rng.shuffle([...Array(CELL_COUNT).keys()]);

  function dfs(pos: number): boolean {
    if (pos >= CELL_COUNT) return true;
    const cell = order[pos]!;
    const digits = rng.shuffle([1, 2, 3, 4, 5, 6]);
    for (const d of digits) {
      if (!canPlace(grid, cell, d)) continue;
      grid[cell] = d;
      if (dfs(pos + 1)) return true;
      grid[cell] = 0;
    }
    return false;
  }

  if (!dfs(0)) {
    // Fallback: sequential fill (still seeded digit order)
    grid.fill(0);
    function dfs2(cell: number): boolean {
      if (cell >= CELL_COUNT) return true;
      if (grid[cell]! !== 0) return dfs2(cell + 1);
      for (const d of rng.shuffle([1, 2, 3, 4, 5, 6])) {
        if (!canPlace(grid, cell, d)) continue;
        grid[cell] = d;
        if (dfs2(cell + 1)) return true;
        grid[cell] = 0;
      }
      return false;
    }
    if (!dfs2(0)) throw new Error('Lattice fillComplete failed');
  }
  return grid;
}

export function gridsEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export { fromCell, toCell };
