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
  type RungMove,
  type RungPlayState,
  type RungPuzzle,
  type RungSolution,
} from './types.js';

export const rungGameModule: GameModule<RungPuzzle, RungSolution, RungMove, RungPlayState> = {
  id: 'rung',
  displayName: 'Rung',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<RungPuzzle, RungSolution> {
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
    const words = solve(puzzle, 1)[0]?.words;
    if (!words) throw new Error('Rung puzzle has no solution');
    return initPlay(puzzle, words);
  },

  applyMove(state, move): MoveResult<RungPlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<RungMove> | null {
    const move = hintMove(state);
    if (!move || move.type !== 'setWord') return null;
    return { move, reason: 'Next rung' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};
