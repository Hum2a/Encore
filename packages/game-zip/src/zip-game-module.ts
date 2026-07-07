import {
  gradeFromSolveTrace,
  makeRng,
  retrySeed,
  type Difficulty,
  type DifficultyScore,
  type GameModule,
  type Generated,
  type GenerateOptions,
  type GenerationStrategy,
  type Hint,
  type MoveResult,
} from '@encore/engine-core';
import { buildFullSolution, deriveClues, addConstraint, generatePuzzle, BAND_CONFIG } from './generate.js';
import { encode, decode } from './encode.js';
import { applyMove, hintMove, initPlay, isSolved, legalExtends } from './play.js';
import { isUnique, solve, solvePuzzle, isValidSolution } from './solver.js';
import type { ZipMove, ZipPlayState, ZipPuzzle, ZipSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

export const zipStrategy: GenerationStrategy<ZipPuzzle, ZipSolution> = {
  buildFullSolution(rng, opts) {
    const band = BAND_CONFIG[opts.difficulty];
    const rows = rng.int(band.rowsMin, band.rowsMax);
    const cols = rng.int(band.rowsMin, band.rowsMax);
    return buildFullSolution(rng, rows, cols);
  },
  deriveClues(solution, rng) {
    const n = solution.order.length;
    let rows = Math.floor(Math.sqrt(n));
    while (rows > 1 && n % rows !== 0) rows--;
    const cols = n / rows;
    return deriveClues(solution, rows, cols, rng, 'medium');
  },
  addConstraint(puzzle, solutions) {
    const canonical = solutions[0]?.order ?? [];
    return addConstraint(puzzle, solutions, canonical);
  },
};

const GENERATION_BUDGET = 16;

function bandMatches(requested: Difficulty, actual: Difficulty): boolean {
  return requested === actual;
}

export const zipGameModule: GameModule<ZipPuzzle, ZipSolution, ZipMove, ZipPlayState> = {
  id: 'zip',
  displayName: 'Zip',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<ZipPuzzle, ZipSolution> {
    let last: Generated<ZipPuzzle, ZipSolution> | null = null;
    for (let attempt = 0; attempt < GENERATION_BUDGET; attempt++) {
      const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
      const rng = makeRng(seed);
      try {
        const generated = generatePuzzle({ ...opts, seed }, rng);
        last = generated;
        const grade = zipGameModule.gradeDifficulty(generated.puzzle);
        if (bandMatches(opts.difficulty, grade.band)) {
          return generated;
        }
      } catch {
        // reseed on failed tighten
      }
    }
    if (last) return last;
    throw new Error(`Zip generation exhausted budget for seed ${opts.seed}`);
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

  applyMove(state, move): MoveResult<ZipPlayState> {
    const result = applyMove(state, move);
    return { state: result.state, valid: result.valid, solved: result.solved };
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<ZipMove> | null {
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
