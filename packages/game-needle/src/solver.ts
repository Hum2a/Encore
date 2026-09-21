import type { SolveTrace } from '@encore/engine-core';
import { categoriesMatching } from './bank.js';
import type { NeedlePuzzle, NeedleSolution } from './types.js';

export function solve(puzzle: NeedlePuzzle, cap = 2): NeedleSolution[] {
  const matches = categoriesMatching(puzzle.members).slice(0, cap);
  const solutions: NeedleSolution[] = [];
  for (const category of matches) {
    const index = puzzle.choices.indexOf(category.label);
    if (index < 0) continue;
    solutions.push({ index, categoryId: category.id });
  }
  return solutions;
}

export function isUnique(puzzle: NeedlePuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

export function solvePuzzle(
  puzzle: NeedlePuzzle,
  cap = 1,
  withTrace = false,
): { solutions: NeedleSolution[]; trace: SolveTrace } {
  const solutions = solve(puzzle, cap);
  return {
    solutions,
    trace: {
      forcedSteps: withTrace ? puzzle.members.length : 0,
      backtrackDepth: solutions.length === 1 ? 0 : 1,
      branchingFactor: Math.max(1, puzzle.choices.length - 1),
    },
  };
}
