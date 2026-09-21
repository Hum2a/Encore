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
  GENERATOR_VERSION,
  sizeForDifficulty,
  type CrestPuzzle,
  type CrestSize,
  type CrestSolution,
} from './types.js';

/** How many marks stay visible. Hard boards keep fewer. */
export const GIVEN_TARGETS: Record<Difficulty, number> = {
  easy: 3,
  medium: 2,
  hard: 2,
};

export function digGivens(
  full: readonly number[],
  size: CrestSize,
  rng: Rng,
  difficulty: Difficulty,
): CrestPuzzle {
  const target = GIVEN_TARGETS[difficulty];
  const board = cloneGrid(full);
  const queens = board.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
  const order = rng.shuffle(queens);

  for (const cell of order) {
    const filled = board.filter((v) => v === 1).length;
    if (filled <= target) break;
    board[cell] = 0;
    const found = solve({ version: GENERATOR_VERSION, size, givens: board }, 2);
    if (found.length !== 1) board[cell] = 1;
  }

  return { version: GENERATOR_VERSION, size, givens: cloneGrid(board) };
}

export function addConstraint(puzzle: CrestPuzzle, solutions: CrestSolution[]): CrestPuzzle {
  const a = solutions[0]?.grid;
  const b = solutions[1]?.grid;
  if (!a || !b) return puzzle;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 1 && b[i] !== 1) {
      const next = cloneGrid(puzzle.givens);
      next[i] = 1;
      return { ...puzzle, givens: next };
    }
  }
  return puzzle;
}

export function crestStrategy(
  difficulty: Difficulty,
): GenerationStrategy<CrestPuzzle, CrestSolution> {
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

export function generatePuzzle(opts: GenerateOptions): Generated<CrestPuzzle, CrestSolution> {
  const strategy = crestStrategy(opts.difficulty);
  const budget = 24;

  for (let attempt = 0; attempt < budget; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const rng = makeRng(seed);
    let built: CrestSolution;
    try {
      built = strategy.buildFullSolution(rng.fork('fill'), { ...opts, seed });
    } catch {
      continue;
    }
    let puzzle = strategy.deriveClues(built, rng.fork('dig'));
    for (let tighten = 0; tighten < budget; tighten++) {
      const solutions = solve(puzzle, 2);
      if (solutions.length === 1) return { puzzle, solution: solutions[0]! };
      if (solutions.length === 0) break;
      puzzle = addConstraint(puzzle, solutions);
    }
  }

  throw new Error(`Crest generation exhausted budget for seed ${opts.seed}`);
}
