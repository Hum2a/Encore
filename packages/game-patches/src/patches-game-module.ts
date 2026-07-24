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
import { decode, encode } from './encode.js';
import { BAND_CONFIG, generatePuzzle } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isUnique, solve, solvePuzzle } from './solver.js';
import type { PatchesMove, PatchesPlayState, PatchesPuzzle, PatchesSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

const GENERATION_BUDGET = 12;

export const patchesGameModule: GameModule<
  PatchesPuzzle,
  PatchesSolution,
  PatchesMove,
  PatchesPlayState
> = {
  id: 'patches',
  displayName: 'Patches',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<PatchesPuzzle, PatchesSolution> {
    for (let attempt = 0; attempt < GENERATION_BUDGET; attempt++) {
      const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
      const rng = makeRng(seed);
      try {
        return generatePuzzle({ ...opts, seed }, rng);
      } catch {
        // reseed on failed uniqueness / partition
      }
    }
    throw new Error(`Patches generation exhausted budget for seed ${opts.seed}`);
  },

  solve(puzzle, cap) {
    return solve(puzzle, cap);
  },

  isUnique(puzzle) {
    return isUnique(puzzle);
  },

  gradeDifficulty(puzzle): DifficultyScore {
    const result = solvePuzzle(puzzle, 1);
    return gradeFromSolveTrace({
      forcedSteps: result.forcedSteps,
      backtrackDepth: result.backtrackDepth,
      branchingFactor: result.branchingFactor,
    });
  },

  init(puzzle) {
    return initPlay(puzzle);
  },

  applyMove(state, move): MoveResult<PatchesPlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<PatchesMove> | null {
    return hintMove(state);
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};

export { BAND_CONFIG };
