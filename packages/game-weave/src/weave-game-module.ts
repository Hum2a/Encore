import {
  gradeFromSolveTrace,
  makeRng,
  retrySeed,
  type DifficultyScore,
  type GameModule,
  type Generated,
  type GenerateOptions,
  type Hint,
  type MoveResult,
} from '@encore/engine-core';
import { encode, decode } from './encode.js';
import { generatePuzzle } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import type { WeaveMove, WeavePlayState, WeavePuzzle, WeaveSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

const GENERATION_BUDGET = 12;

export const weaveGameModule: GameModule<WeavePuzzle, WeaveSolution, WeaveMove, WeavePlayState> = {
  id: 'weave',
  displayName: 'Weave',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<WeavePuzzle, WeaveSolution> {
    for (let attempt = 0; attempt < GENERATION_BUDGET; attempt++) {
      const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
      const rng = makeRng(seed);
      try {
        return generatePuzzle({ ...opts, seed }, rng);
      } catch {
        // reseed
      }
    }
    throw new Error(`Weave generation exhausted budget for seed ${opts.seed}`);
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
    return initPlay(puzzle);
  },

  applyMove(state, move): MoveResult<WeavePlayState> {
    const result = applyMove(state, move);
    return {
      state: result.state,
      valid: result.valid,
      solved: result.solved,
      ...(result.reason ? { reason: result.reason } : {}),
    };
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<WeaveMove> | null {
    const move = hintMove(state);
    if (!move) return null;
    if (move.type === 'backtrack') return { move, reason: 'Undo to last correct step' };
    return { move, reason: 'Next cell on a solution path' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};
