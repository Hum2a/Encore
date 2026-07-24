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
import type { Cell, StitchPuzzle, StitchSolution } from './types.js';

export interface SolveOptions {
  readonly cap?: number;
  readonly collectTrace?: boolean;
}

export interface SolveResult {
  readonly solutions: StitchSolution[];
  readonly trace: SolveTrace;
}

function endCell(puzzle: StitchPuzzle): Cell | undefined {
  const maxLabel = puzzle.waypoints.reduce((m, w) => Math.max(m, w.label), 0);
  return puzzle.waypoints.find((w) => w.label === maxLabel)?.cell;
}

function floodReachable(
  head: Cell,
  visited: Set<Cell>,
  puzzle: StitchPuzzle,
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

  let qi = 0;
  while (qi < queue.length) {
    const cur = queue[qi++]!;
    for (const n of neighbors(cur, rows, cols)) {
      if (!unvisited.has(n) || reachable.has(n) || isWalled(walls, cur, n)) continue;
      reachable.add(n);
      queue.push(n);
    }
  }

  return reachable;
}

function countDegreeOne(unvisited: Set<Cell>, puzzle: StitchPuzzle, walls: Set<string>): number {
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
  puzzle: StitchPuzzle,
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

export function solvePuzzle(puzzle: StitchPuzzle, cap = 2, collectTrace = false): SolveResult {
  const walls = wallSet(puzzle.walls);
  const start = startCell(puzzle);
  const end = endCell(puzzle);
  const maxLabel = puzzle.waypoints.length;
  const solutions: StitchSolution[] = [];
  let forcedSteps = 0;
  let branchSum = 0;
  let branchCount = 0;
  let maxBacktrack = 0;

  const visited = new Set<Cell>([start]);
  const path: Cell[] = [start];
  let nextExpectedLabel = maxLabel > 1 ? 2 : maxLabel + 1;

  function dfs(depth: number): void {
    if (solutions.length >= cap) return;

    if (path.length === totalCells(puzzle)) {
      // End-on-K: full Hamiltonian path must finish on the highest waypoint.
      if (end === undefined || path[path.length - 1] === end) {
        solutions.push({ order: [...path] });
      } else if (collectTrace) {
        maxBacktrack = Math.max(maxBacktrack, depth + 1);
      }
      return;
    }

    const head = path[path.length - 1]!;
    const unvisited = new Set<Cell>();
    for (let c = 0; c < totalCells(puzzle); c++) {
      if (!visited.has(c)) unvisited.add(c);
    }

    const reachable = floodReachable(head, visited, puzzle, walls);
    if (reachable.size !== unvisited.size) {
      maxBacktrack = Math.max(maxBacktrack, depth + 1);
      return;
    }

    // Remaining cells must form a path (≤2 degree-1 endpoints). More than two ⇒ dead end.
    if (countDegreeOne(unvisited, puzzle, walls) > 2) {
      maxBacktrack = Math.max(maxBacktrack, depth + 1);
      return;
    }

    const moves = legalNextCells(head, visited, puzzle, walls, nextExpectedLabel);
    if (moves.length === 0) {
      maxBacktrack = Math.max(maxBacktrack, depth + 1);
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
      dfs(depth + 1);
      nextExpectedLabel = saved;
      path.pop();
      visited.delete(next);
      if (solutions.length >= cap) return;
    }

    maxBacktrack = Math.max(maxBacktrack, depth + 1);
  }

  dfs(0);

  const trace: SolveTrace = {
    forcedSteps,
    backtrackDepth: maxBacktrack,
    branchingFactor: branchCount > 0 ? branchSum / branchCount : 0,
  };

  return { solutions, trace };
}

export function solve(puzzle: StitchPuzzle, cap = 2): StitchSolution[] {
  return solvePuzzle(puzzle, cap).solutions;
}

export function isUnique(puzzle: StitchPuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

/** Validate a candidate solution against puzzle constraints. */
export function isValidSolution(puzzle: StitchPuzzle, order: readonly Cell[]): boolean {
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
