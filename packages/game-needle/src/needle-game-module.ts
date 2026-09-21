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
import { generatePuzzle } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import {
  GENERATOR_VERSION,
  type NeedleMove,
  type NeedlePlayState,
  type NeedlePuzzle,
  type NeedleSolution,
} from './types.js';

export const needleGameModule: GameModule<
  NeedlePuzzle,
  NeedleSolution,
  NeedleMove,
  NeedlePlayState
> = {
  id: 'needle',
  displayName: 'Needle',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<NeedlePuzzle, NeedleSolution> {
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
    const solution = solve(puzzle, 1)[0];
    if (!solution) throw new Error('Needle puzzle has no solution');
    return initPlay(puzzle, solution.index, solution.categoryId);
  },

  applyMove(state, move): MoveResult<NeedlePlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<NeedleMove> | null {
    const move = hintMove(state);
    if (!move || move.type !== 'eliminate') return null;
    return { move, reason: 'Rule out a choice' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};
