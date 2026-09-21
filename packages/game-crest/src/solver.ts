import type { Rng, SolveTrace } from '@encore/engine-core';
import { attacks, cloneGrid, isSafePlacement } from './rules.js';
import { cellCount, type CrestPuzzle, type CrestSize, type CrestSolution } from './types.js';

function fixedColumns(givens: readonly number[], size: number): number[] | null {
  const colForRow = new Array<number>(size).fill(-1);
  const usedCol = new Array<boolean>(size).fill(false);
  for (let cell = 0; cell < cellCount(size); cell++) {
    if ((givens[cell] ?? 0) !== 1) continue;
    const row = Math.floor(cell / size);
    const col = cell % size;
    if (colForRow[row] !== -1 && colForRow[row] !== col) return null;
    if (usedCol[col] && colForRow[row] !== col) return null;
    if (colForRow[row] === col) continue;
    for (let r = 0; r < size; r++) {
      const c = colForRow[r]!;
      if (c < 0 || r === row) continue;
      if (attacks(row, col, r, c)) return null;
    }
    colForRow[row] = col;
    usedCol[col] = true;
  }
  return colForRow;
}

function gridFromColumns(cols: readonly number[], size: number): number[] {
  const grid = new Array<number>(cellCount(size)).fill(0);
  for (let r = 0; r < size; r++) {
    const c = cols[r]!;
    if (c >= 0) grid[r * size + c] = 1;
  }
  return grid;
}

export function solveGrid(
  givens: readonly number[],
  size: number,
  cap = 2,
  withTrace = false,
): { solutions: number[][]; trace: SolveTrace } {
  const solutions: number[][] = [];
  let forcedSteps = 0;
  let backtrackDepth = 0;
  let branchSum = 0;
  let branchCount = 0;
  const fixed = fixedColumns(givens, size);
  const trace = (): SolveTrace => ({
    forcedSteps,
    backtrackDepth,
    branchingFactor: branchCount === 0 ? 1 : Math.round(branchSum / branchCount),
  });
  if (!fixed) return { solutions, trace: trace() };

  const cols = [...fixed];
  const used = new Array<boolean>(size).fill(false);
  for (const c of cols) if (c >= 0) used[c] = true;

  function dfs(row: number): boolean {
    if (solutions.length >= cap) return true;
    if (row === size) {
      const grid = gridFromColumns(cols, size);
      if (isSafePlacement(grid, size)) solutions.push(grid);
      return solutions.length >= cap;
    }
    if (cols[row]! >= 0) return dfs(row + 1);
    const opts: number[] = [];
    for (let c = 0; c < size; c++) {
      if (used[c]) continue;
      let ok = true;
      for (let r = 0; r < size; r++) {
        const placed = cols[r]!;
        if (placed < 0) continue;
        if (attacks(row, c, r, placed)) {
          ok = false;
          break;
        }
      }
      if (ok) opts.push(c);
    }
    if (withTrace) {
      if (opts.length === 1) forcedSteps += 1;
      branchSum += opts.length;
      branchCount += 1;
    }
    if (opts.length === 0) {
      if (withTrace) backtrackDepth += 1;
      return false;
    }
    for (const c of opts) {
      cols[row] = c;
      used[c] = true;
      if (dfs(row + 1)) return true;
      used[c] = false;
      cols[row] = -1;
    }
    if (withTrace) backtrackDepth += 1;
    return false;
  }

  dfs(0);
  return { solutions, trace: trace() };
}

export function solve(puzzle: CrestPuzzle, cap = 2): CrestSolution[] {
  return solveGrid(puzzle.givens, puzzle.size, cap).solutions.map((grid) => ({ grid }));
}

export function isUnique(puzzle: CrestPuzzle): boolean {
  return solveGrid(puzzle.givens, puzzle.size, 2).solutions.length === 1;
}

export function solvePuzzle(
  puzzle: CrestPuzzle,
  cap = 1,
  withTrace = false,
): { solutions: CrestSolution[]; trace: SolveTrace } {
  const { solutions, trace } = solveGrid(puzzle.givens, puzzle.size, cap, withTrace);
  return { solutions: solutions.map((grid) => ({ grid })), trace };
}

export function fillComplete(size: CrestSize, rng: Rng): number[] {
  const cols = new Array<number>(size).fill(-1);
  const used = new Array<boolean>(size).fill(false);

  function dfs(row: number): boolean {
    if (row === size) return true;
    const order = rng.shuffle([...Array(size).keys()]);
    for (const c of order) {
      if (used[c]) continue;
      let ok = true;
      for (let r = 0; r < row; r++) {
        if (attacks(row, c, r, cols[r]!)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      cols[row] = c;
      used[c] = true;
      if (dfs(row + 1)) return true;
      used[c] = false;
      cols[row] = -1;
    }
    return false;
  }

  if (!dfs(0)) throw new Error('Crest fillComplete failed');
  const grid = gridFromColumns(cols, size);
  if (!isSafePlacement(grid, size)) throw new Error('Crest fillComplete failed');
  return grid;
}

export function cloneBoard(grid: readonly number[]): number[] {
  return cloneGrid(grid);
}
