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
import { generatePuzzle, polarStrategy } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import {
  GENERATOR_VERSION,
  type PolarMove,
  type PolarPlayState,
  type PolarPuzzle,
  type PolarSolution,
} from './types.js';

export const polarGameModule: GameModule<PolarPuzzle, PolarSolution, PolarMove, PolarPlayState> = {
  id: 'polar',
  displayName: 'Polar',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<PolarPuzzle, PolarSolution> {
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
    if (!grid) throw new Error('Polar puzzle has no solution');
    return initPlay(puzzle, grid);
  },

  applyMove(state, move): MoveResult<PolarPlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<PolarMove> | null {
    const move = hintMove(state);
    if (!move || move.type !== 'place') return null;
    return { move, reason: move.value === 0 ? 'Clear a wrong tile' : 'Forced tile' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};

export { polarStrategy };
