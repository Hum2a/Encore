import {
  retrySeed,
  type Difficulty,
  type GenerateOptions,
  type Generated,
  type GenerationStrategy,
  type Rng,
} from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import { cloneGrid } from './grid.js';
import { fillComplete, solve } from './solver.js';
import {
  CELL_COUNT,
  GENERATOR_VERSION,
  SIZE,
  type LatticePuzzle,
  type LatticeSolution,
} from './types.js';

/** Target given counts by difficulty (of 36). */
export const GIVEN_TARGETS: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 22, max: 26 },
  medium: { min: 16, max: 20 },
  hard: { min: 12, max: 15 },
};

export function digGivens(
  full: readonly number[],
  rng: Rng,
  difficulty: Difficulty,
): LatticePuzzle {
  const { min, max } = GIVEN_TARGETS[difficulty];
  const target = rng.int(min, max);
  const board = cloneGrid(full);
  const order = rng.shuffle([...Array(CELL_COUNT).keys()]);

  for (const cell of order) {
    const filled = board.filter((v) => v > 0).length;
    if (filled <= target) break;
    const saved = board[cell]!;
    board[cell] = 0;
    const n = solve({ version: GENERATOR_VERSION, size: SIZE, givens: board }, 2).length;
    if (n !== 1) board[cell] = saved;
  }

  return {
    version: GENERATOR_VERSION,
    size: SIZE,
    givens: board,
  };
}

export function addConstraint(
  puzzle: LatticePuzzle,
  solutions: LatticeSolution[],
): LatticePuzzle {
  const a = solutions[0]?.grid;
  const b = solutions[1]?.grid;
  if (!a || !b) return puzzle;
  const diffs: number[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (a[i] !== b[i]) diffs.push(i);
  }
  if (!diffs.length) return puzzle;
  const cell = diffs[0]!;
  const next = cloneGrid(puzzle.givens);
  next[cell] = a[cell]!;
  return { ...puzzle, givens: next };
}

export const latticeStrategy: GenerationStrategy<LatticePuzzle, LatticeSolution> = {
  buildFullSolution(rng) {
    return { grid: fillComplete(rng) };
  },
  deriveClues(solution, rng) {
    return digGivens(solution.grid, rng, 'medium');
  },
  addConstraint,
};

export function generatePuzzle(opts: GenerateOptions): Generated<LatticePuzzle, LatticeSolution> {
  const budget = 48;
  const difficulty = opts.difficulty;

  for (let attempt = 0; attempt < budget; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const rng = makeRng(seed);
    const solution = { grid: fillComplete(rng.fork('fill')) };
    let puzzle = digGivens(solution.grid, rng.fork('dig'), difficulty);

    for (let tighten = 0; tighten < budget; tighten++) {
      const solutions = solve(puzzle, 2);
      if (solutions.length === 1) {
        return { puzzle, solution: solutions[0]! };
      }
      if (solutions.length === 0) break;
      puzzle = addConstraint(puzzle, solutions);
    }
  }

  throw new Error(`Lattice generation exhausted budget for seed ${opts.seed}`);
}
