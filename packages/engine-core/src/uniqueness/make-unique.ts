import { makeRng } from '../rng/make-rng.js';
import { retrySeed } from '../rng/seeds.js';
import type { GameModule, Generated, GenerateOptions, GenerationStrategy } from '../game/types.js';

export interface MakeUniqueOptions {
  /** Max outer reseed attempts when derivation yields 0 solutions. Default 32. */
  readonly budget?: number;
}

/**
 * Shared uniqueness harness:
 * buildFullSolution → deriveClues → solve(cap=2) → ship | addConstraint | reseed
 */
export function makeUnique<Puzzle, Solution, Move, PlayState>(
  module: GameModule<Puzzle, Solution, Move, PlayState>,
  strategy: GenerationStrategy<Puzzle, Solution>,
  opts: GenerateOptions,
  options: MakeUniqueOptions = {},
): Generated<Puzzle, Solution> {
  const budget = options.budget ?? 32;

  for (let attempt = 0; attempt < budget; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const rng = makeRng(seed);
    const solution = strategy.buildFullSolution(rng, { ...opts, seed });
    let puzzle = strategy.deriveClues(solution, rng);

    for (let tighten = 0; tighten < budget; tighten++) {
      const solutions = module.solve(puzzle, 2);
      if (solutions.length === 1) {
        return { puzzle, solution: solutions[0]! };
      }
      if (solutions.length === 0) break;
      puzzle = strategy.addConstraint(puzzle, solutions);
    }
  }

  throw new Error(`makeUnique exhausted budget for seed ${opts.seed}`);
}
