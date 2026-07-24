import {
  gradeFromSolveTrace,
  makeRng,
  retrySeed,
  type DifficultyScore,
  type GameModule,
  type Generated,
  type GenerateOptions,
  type GenerationStrategy,
  type Hint,
  type MoveResult,
} from '@encore/engine-core';
import {
  buildFullSolution,
  deriveClues,
  addConstraint,
  generatePuzzle,
  BAND_CONFIG,
} from './generate.js';
import { encode, decode } from './encode.js';
import { applyMove, hintMove, initPlay, isSolved, legalExtends } from './play.js';
import { isUnique, solve, solvePuzzle, isValidSolution } from './solver.js';
import type { StitchMove, StitchPlayState, StitchPuzzle, StitchSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

export const stitchStrategy: GenerationStrategy<StitchPuzzle, StitchSolution> = {
  buildFullSolution(rng, opts) {
    const size = BAND_CONFIG[opts.difficulty].rowsMin;
    return buildFullSolution(rng, size, size);
  },
  deriveClues(solution, rng) {
    const n = solution.order.length;
    const size = Math.round(Math.sqrt(n));
    const difficulty = size <= 5 ? 'easy' : size <= 6 ? 'medium' : 'hard';
    return deriveClues(solution, size, size, rng, difficulty);
  },
  addConstraint(puzzle, solutions) {
    // Prefer the intended (first) solution as canonical when using makeUnique.
    const canonical = solutions[0]?.order ?? [];
    return addConstraint(puzzle, solutions, canonical);
  },
};

const GENERATION_BUDGET = 8;

export const stitchGameModule: GameModule<
  StitchPuzzle,
  StitchSolution,
  StitchMove,
  StitchPlayState
> = {
  id: 'stitch',
  displayName: 'Stitch',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<StitchPuzzle, StitchSolution> {
    // Soft grade gate (product decision): band ≈ grid size + clue/wall targets.
    // See ADR 0006 / encore-stitch-spec §8 — not a hard solver-band reseed loop.
    for (let attempt = 0; attempt < GENERATION_BUDGET; attempt++) {
      const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
      const rng = makeRng(seed);
      try {
        return generatePuzzle({ ...opts, seed }, rng);
      } catch {
        // reseed on failed tighten
      }
    }
    throw new Error(`Stitch generation exhausted budget for seed ${opts.seed}`);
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

  applyMove(state, move): MoveResult<StitchPlayState> {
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

  hint(state): Hint<StitchMove> | null {
    const move = hintMove(state);
    if (!move) return null;
    const forced = legalExtends(state);
    if (forced.length === 1 && move.type === 'extend' && move.to === forced[0]) {
      return { move, reason: 'Forced move' };
    }
    if (move.type === 'backtrack') {
      return { move, reason: 'Undo to last correct step' };
    }
    return { move, reason: 'Next cell on solution path' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};

export { isValidSolution };
