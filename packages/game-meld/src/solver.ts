import type { SolveTrace } from '@encore/engine-core';
import { applyMergeCells, cellsKey, countTiles, legalMerges } from './tiles.js';
import type { MeldCell, MeldPuzzle, MeldSolution } from './types.js';

/**
 * Node budget for one search. Every shipped board is accepted only when it
 * clears well inside `GENERATE_SOLVE_BUDGET`, so this leaves headroom for the
 * deeper states a player can reach.
 */
export const SOLVE_BUDGET = 60_000;

/** A board is only published when the search clears it inside this budget. */
export const GENERATE_SOLVE_BUDGET = 25_000;

/**
 * Depth-first search over directed merges.
 *
 * Meld boards are commutative: the same set of merges clears the board in many
 * orders, so `solve` reports "at least one finish exists" rather than counting
 * orderings. Boards that would need more than `budget` nodes report no finish;
 * generation rejects those, so a false negative never ships.
 */
export function solveFrom(
  size: number,
  cells: readonly MeldCell[],
  cap = 1,
  budget = SOLVE_BUDGET,
): MeldSolution[] {
  const solutions: MeldSolution[] = [];
  const seen = new Set<string>();
  const path: Array<{ from: number; to: number }> = [];
  let nodes = 0;

  const walk = (board: readonly MeldCell[]): void => {
    if (solutions.length >= cap) return;
    if (nodes > budget) return;
    nodes += 1;
    if (countTiles(board) === 1) {
      solutions.push({ moves: [...path] });
      return;
    }
    const key = cellsKey(board);
    if (seen.has(key)) return;
    seen.add(key);
    for (const move of legalMerges(size, board)) {
      path.push(move);
      walk(applyMergeCells(size, board, move.from, move.to));
      path.pop();
      if (solutions.length >= cap) return;
    }
  };

  walk(cells);
  return solutions;
}

/** True when the search clears the board inside `budget` nodes. */
export function clearsWithin(
  size: number,
  cells: readonly MeldCell[],
  budget = GENERATE_SOLVE_BUDGET,
): boolean {
  return solveFrom(size, cells, 1, budget).length === 1;
}

export function solve(puzzle: MeldPuzzle, cap = 2, budget = SOLVE_BUDGET): MeldSolution[] {
  return solveFrom(puzzle.size, puzzle.cells, cap, budget);
}

/**
 * Solvable is the invariant for Meld. There is no single canonical order, so
 * `isUnique` means "exactly one finish exists" only in the trivial sense that
 * the board can be cleared; see ADR 0028.
 */
export function isSolvable(puzzle: MeldPuzzle): boolean {
  return solveFrom(puzzle.size, puzzle.cells, 1).length === 1;
}

export function solveTrace(puzzle: MeldPuzzle): SolveTrace {
  const moves = solveFrom(puzzle.size, puzzle.cells, 1)[0]?.moves.length ?? 0;
  const tiles = countTiles(puzzle.cells);
  return {
    forcedSteps: Math.max(0, moves),
    backtrackDepth: 0,
    branchingFactor: Math.max(1, tiles - moves),
  };
}
