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
import { crestStrategy, generatePuzzle } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import {
  GENERATOR_VERSION,
  type CrestMove,
  type CrestPlayState,
  type CrestPuzzle,
  type CrestSolution,
} from './types.js';

export const crestGameModule: GameModule<CrestPuzzle, CrestSolution, CrestMove, CrestPlayState> = {
  id: 'crest',
  displayName: 'Crest',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<CrestPuzzle, CrestSolution> {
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
    const grid = solve(puzzle, 1)[0]?.grid;
    if (!grid) throw new Error('Crest puzzle has no solution');
    return initPlay(puzzle, grid);
  },

  applyMove(state, move): MoveResult<CrestPlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<CrestMove> | null {
    const move = hintMove(state);
    if (!move || move.type !== 'place') return null;
    return { move, reason: move.value === 1 ? 'Place a mark' : 'Clear a mark' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};

export { crestStrategy };
