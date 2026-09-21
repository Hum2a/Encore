import type { SolveTrace } from '@encore/engine-core';
import { collectChains } from './graph.js';
import type { RungPuzzle, RungSolution } from './types.js';

export function solve(puzzle: RungPuzzle, cap = 2): RungSolution[] {
  return collectChains(puzzle.start, puzzle.end, puzzle.length, cap).map((words) => ({ words }));
}

export function isUnique(puzzle: RungPuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

export function solvePuzzle(
  puzzle: RungPuzzle,
  cap = 1,
  withTrace = false,
): { solutions: RungSolution[]; trace: SolveTrace } {
  const solutions = solve(puzzle, cap);
  const trace: SolveTrace = {
    forcedSteps: withTrace ? Math.max(0, puzzle.length - 2) : 0,
    backtrackDepth: solutions.length === 1 ? 0 : 1,
    branchingFactor: solutions.length === 1 ? 1 : 2,
  };
  return { solutions, trace };
}
