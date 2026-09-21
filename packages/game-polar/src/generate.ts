import {
  makeRng,
  retrySeed,
  type Difficulty,
  type GenerateOptions,
  type Generated,
  type GenerationStrategy,
  type Rng,
} from '@encore/engine-core';
import { cloneGrid } from './rules.js';
import { fillComplete, solve } from './solver.js';
import {
  cellCount,
  GENERATOR_VERSION,
  sizeForDifficulty,
  type PolarPuzzle,
  type PolarSize,
  type PolarSolution,
} from './types.js';

/** Inclusive given-count targets. Hard stays on 8x8 with fewer clues. */
export const GIVEN_TARGETS: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 18, max: 24 },
  medium: { min: 34, max: 42 },
  hard: { min: 26, max: 32 },
};

export function digGivens(
  full: readonly number[],
  size: PolarSize,
  rng: Rng,
  difficulty: Difficulty,
): PolarPuzzle {
  const { min, max } = GIVEN_TARGETS[difficulty];
  const target = rng.int(min, max);
  const board = cloneGrid(full);
  const order = rng.shuffle([...Array(cellCount(size)).keys()]);

  for (const cell of order) {
    const filled = board.filter((v) => v > 0).length;
    if (filled <= target) break;
    const saved = board[cell]!;
    board[cell] = 0;
    const found = solve({ version: GENERATOR_VERSION, size, givens: board }, 2);
    if (found.length !== 1) board[cell] = saved;
  }

  return {
    version: GENERATOR_VERSION,
    size,
    givens: cloneGrid(board),
  };
}

export function addConstraint(puzzle: PolarPuzzle, solutions: PolarSolution[]): PolarPuzzle {
  const a = solutions[0]?.grid;
  const b = solutions[1]?.grid;
  if (!a || !b) return puzzle;
  const diffs: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diffs.push(i);
  }
  if (!diffs.length) return puzzle;
  const cell = diffs[0]!;
  const next = cloneGrid(puzzle.givens);
  next[cell] = a[cell]!;
  return { ...puzzle, givens: next };
}

export function polarStrategy(
  difficulty: Difficulty,
): GenerationStrategy<PolarPuzzle, PolarSolution> {
  const size = sizeForDifficulty(difficulty);
  return {
    buildFullSolution(rng) {
      return { grid: fillComplete(size, rng) };
    },
    deriveClues(solution, rng) {
      return digGivens(solution.grid, size, rng, difficulty);
    },
    addConstraint,
  };
}

/**
 * Same loop as engine-core `makeUnique`: full grid, dig clues, solve(cap=2),
 * restore a differing cell, or reseed. Inlined so digging can see difficulty.
 */
export function generatePuzzle(opts: GenerateOptions): Generated<PolarPuzzle, PolarSolution> {
  const strategy = polarStrategy(opts.difficulty);
  const budget = 16;

  for (let attempt = 0; attempt < budget; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const rng = makeRng(seed);
    let solution: PolarSolution;
    try {
      solution = strategy.buildFullSolution(rng.fork('fill'), { ...opts, seed });
    } catch {
      continue;
    }
    let puzzle = strategy.deriveClues(solution, rng.fork('dig'));

    for (let tighten = 0; tighten < budget; tighten++) {
      const solutions = solve(puzzle, 2);
      if (solutions.length === 1) return { puzzle, solution: solutions[0]! };
      if (solutions.length === 0) break;
      puzzle = addConstraint(puzzle, solutions);
    }
  }

  throw new Error(`Polar generation exhausted budget for seed ${opts.seed}`);
}
