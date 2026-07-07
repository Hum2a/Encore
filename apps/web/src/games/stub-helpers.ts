import { stubGameModule, type StubPuzzle } from '@encore/engine-core';

/** Column index of the unique solution cell for a stub puzzle. */
export function getStubAnswerCol(puzzle: StubPuzzle): number {
  const solution = stubGameModule.solve(puzzle, 1)[0]?.value;
  if (solution === undefined) return 0;
  return solution - puzzle.min;
}

export function getStubAnswer(puzzle: StubPuzzle): number {
  return stubGameModule.solve(puzzle, 1)[0]?.value ?? puzzle.min;
}
