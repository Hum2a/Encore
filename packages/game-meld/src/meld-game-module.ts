import type {
  DifficultyScore,
  GameModule,
  Generated,
  GenerateOptions,
  Hint,
  MoveResult,
} from '@encore/engine-core';
import { decode, encode } from './encode.js';
import { generatePuzzle } from './generate.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { isSolvable, solve, solveTrace } from './solver.js';
import { countTiles, isWildcard } from './tiles.js';
import {
  GENERATOR_VERSION,
  type MeldMove,
  type MeldPlayState,
  type MeldPuzzle,
  type MeldSolution,
} from './types.js';

export const meldGameModule: GameModule<MeldPuzzle, MeldSolution, MeldMove, MeldPlayState> = {
  id: 'meld',
  displayName: 'Meld',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<MeldPuzzle, MeldSolution> {
    return generatePuzzle(opts);
  },

  solve(puzzle, cap = 2) {
    return solve(puzzle, cap);
  },

  /**
   * Number merges are commutative, so a Meld board has many valid finishes.
   * The shared invariant becomes "solvable by construction" here instead of
   * "exactly one solution". See ADR 0028-meld-number-merge.
   */
  isUnique(puzzle) {
    return isSolvable(puzzle);
  },

  gradeDifficulty(puzzle): DifficultyScore {
    const tiles = countTiles(puzzle.cells);
    const wildcards = puzzle.cells.filter((cell) => cell !== null && isWildcard(cell)).length;
    const empties = puzzle.cells.length - tiles;
    const score = tiles * 4 + wildcards * 6 + empties;
    const band = puzzle.size <= 3 ? 'easy' : puzzle.size === 4 ? 'medium' : 'hard';
    return { score, band, trace: solveTrace(puzzle) };
  },

  init(puzzle) {
    return initPlay(puzzle);
  },

  applyMove(state, move): MoveResult<MeldPlayState> {
    return applyMove(state, move);
  },

  isSolved(state) {
    return isSolved(state);
  },

  hint(state): Hint<MeldMove> | null {
    const move = hintMove(state);
    if (!move) return null;
    return { move, reason: 'Merge this pair' };
  },

  encode(puzzle) {
    return encode(puzzle);
  },

  decode(encoded) {
    return decode(encoded);
  },
};
