import {
  gradeFromSolveTrace,
  type DifficultyScore,
  type GameModule,
  type Generated,
  type GenerateOptions,
  type Hint,
  type MoveResult,
} from '@encore/engine-core';
import { decode, encode } from './encode.js';
import { generatePuzzle, latticeStrategy } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import type { LatticeMove, LatticePlayState, LatticePuzzle, LatticeSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

export const latticeGameModule: GameModule<
  LatticePuzzle,
  LatticeSolution,
  LatticeMove,
  LatticePlayState
> = {
  id: 'lattice',
  displayName: 'Lattice',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<LatticePuzzle, LatticeSolution> {
    return generatePuzzle(opts);
  },

  solve(puzzle, cap) {
    return solve(puzzle, cap);
  },

  isUnique(puzzle) {
    return isUnique(puzzle);
  },

  gradeDifficulty(puzzle): DifficultyScore {
    const { trace } = solvePuzzle(puzzle, 1, true);
    return gradeFromSolveTrace(trace);
  },

  init(puzzle) {
    const solutions = solve(puzzle, 1);
    const grid = solutions[0]?.grid;
    if (!grid) throw new Error('Lattice puzzle has no solution');
    return initPlay(puzzle, grid);
  },

  applyMove(state, move): MoveResult<LatticePlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<LatticeMove> | null {
    const move = hintMove(state);
    if (!move || move.type !== 'place') return null;
    return { move, reason: 'Forced digit' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};

export { latticeStrategy };
