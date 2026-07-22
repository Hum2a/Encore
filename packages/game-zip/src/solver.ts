import type { SolveTrace } from '@encore/engine-core';
import {
  isOrthAdjacent,
  isWalled,
  neighbors,
  startCell,
  totalCells,
  wallSet,
  waypointAt,
} from './grid.js';
import type { Cell, ZipPuzzle, ZipSolution } from './types.js';

export interface SolveOptions {
  readonly cap?: number;
  readonly collectTrace?: boolean;
}

export interface SolveResult {
  readonly solutions: ZipSolution[];
  readonly trace: SolveTrace;
}

function floodReachable(
  head: Cell,
  visited: Set<Cell>,
  puzzle: ZipPuzzle,
  walls: Set<string>,
): Set<Cell> {
  const { rows, cols } = puzzle;
  const unvisited = new Set<Cell>();
  for (let c = 0; c < totalCells(puzzle); c++) {
    if (!visited.has(c)) unvisited.add(c);
  }

  const reachable = new Set<Cell>();
  const queue: Cell[] = [];

  if (unvisited.has(head)) {
    queue.push(head);
    reachable.add(head);
  } else {
    for (const n of neighbors(head, rows, cols)) {
      if (unvisited.has(n) && !isWalled(walls, head, n)) {
        queue.push(n);
        reachable.add(n);
      }
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of neighbors(cur, rows, cols)) {
      if (!unvisited.has(n) || reachable.has(n) || isWalled(walls, cur, n)) continue;
      reachable.add(n);
      queue.push(n);
    }
  }

  return reachable;
}

function countDegreeOne(unvisited: Set<Cell>, puzzle: ZipPuzzle, walls: Set<string>): number {
  let count = 0;
  for (const cell of unvisited) {
    let deg = 0;
    for (const n of neighbors(cell, puzzle.rows, puzzle.cols)) {
      if (unvisited.has(n) && !isWalled(walls, cell, n)) deg++;
    }
    if (deg === 1) count++;
  }
  return count;
}

function legalNextCells(
  head: Cell,
  visited: Set<Cell>,
  puzzle: ZipPuzzle,
  walls: Set<string>,
  nextExpectedLabel: number,
): Cell[] {
  const out: Cell[] = [];
  for (const n of neighbors(head, puzzle.rows, puzzle.cols)) {
    if (visited.has(n) || isWalled(walls, head, n)) continue;
    const label = waypointAt(puzzle, n);
    if (label !== undefined && label !== nextExpectedLabel) continue;
    out.push(n);
  }
  return out;
}

export function solvePuzzle(puzzle: ZipPuzzle, cap = 2, collectTrace = false): SolveResult {
  const walls = wallSet(puzzle.walls);
  const start = startCell(puzzle);
  const maxLabel = puzzle.waypoints.length;
  const solutions: ZipSolution[] = [];
  let forcedSteps = 0;
  let branchSum = 0;
  let branchCount = 0;
  let maxBacktrack = 0;
  let currentDepth = 0;

  const visited = new Set<Cell>([start]);
  const path: Cell[] = [start];
  let nextExpectedLabel = maxLabel > 1 ? 2 : maxLabel + 1;

  function dfs(): void {
    if (solutions.length >= cap) return;

    if (path.length === totalCells(puzzle)) {
      solutions.push({ order: [...path] });
      return;
    }

    const head = path[path.length - 1]!;
    const unvisited = new Set<Cell>();
    for (let c = 0; c < totalCells(puzzle); c++) {
      if (!visited.has(c)) unvisited.add(c);
    }

    const reachable = floodReachable(head, visited, puzzle, walls);
    if (reachable.size !== unvisited.size) {
      currentDepth++;
      maxBacktrack = Math.max(maxBacktrack, currentDepth);
      currentDepth--;
      return;
    }

    if (countDegreeOne(unvisited, puzzle, walls) > 2) {
      currentDepth++;
      maxBacktrack = Math.max(maxBacktrack, currentDepth);
      currentDepth--;
      return;
    }

    const moves = legalNextCells(head, visited, puzzle, walls, nextExpectedLabel);
    if (moves.length === 0) {
      currentDepth++;
      maxBacktrack = Math.max(maxBacktrack, currentDepth);
      currentDepth--;
      return;
    }

    if (collectTrace) {
      branchSum += moves.length;
      branchCount++;
      if (moves.length === 1) forcedSteps++;
    }

    for (const next of moves) {
      visited.add(next);
      path.push(next);
      const label = waypointAt(puzzle, next);
      const saved = nextExpectedLabel;
      if (label === nextExpectedLabel) nextExpectedLabel++;
      dfs();
      nextExpectedLabel = saved;
      path.pop();
      visited.delete(next);
      if (solutions.length >= cap) return;
    }

    currentDepth++;
    maxBacktrack = Math.max(maxBacktrack, currentDepth);
    currentDepth--;
  }

  dfs();

  const trace: SolveTrace = {
    forcedSteps,
    backtrackDepth: maxBacktrack,
    branchingFactor: branchCount > 0 ? branchSum / branchCount : 0,
  };

  return { solutions, trace };
}

export function solve(puzzle: ZipPuzzle, cap = 2): ZipSolution[] {
  return solvePuzzle(puzzle, cap).solutions;
}

export function isUnique(puzzle: ZipPuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

/** Validate a candidate solution against puzzle constraints. */
export function isValidSolution(puzzle: ZipPuzzle, order: readonly Cell[]): boolean {
  if (order.length !== totalCells(puzzle)) return false;
  const seen = new Set<Cell>();
  const walls = wallSet(puzzle.walls);
  for (let i = 0; i < order.length; i++) {
    const cell = order[i]!;
    if (seen.has(cell)) return false;
    seen.add(cell);
    if (i > 0) {
      const prev = order[i - 1]!;
      if (!isOrthAdjacent(prev, cell, puzzle.cols) || isWalled(walls, prev, cell)) return false;
    }
  }
  if (order[0] !== startCell(puzzle)) return false;

  const maxLabel = puzzle.waypoints.reduce((m, w) => Math.max(m, w.label), 0);
  const endWp = puzzle.waypoints.find((w) => w.label === maxLabel);
  if (!endWp || order[order.length - 1] !== endWp.cell) return false;

  let nextLabel = 2;
  for (const cell of order) {
    const label = waypointAt(puzzle, cell);
    if (label === 1) continue;
    if (label !== undefined) {
      if (label !== nextLabel) return false;
      nextLabel++;
    }
  }
  return nextLabel === maxLabel + 1;
}
