import { expect } from 'vitest';
import type { GameModule, GenerateOptions } from '../game/types.js';

/**
 * Assert every seed produces a puzzle with exactly one solution.
 */
export function assertUnique<Puzzle, Solution, Move, PlayState>(
  module: GameModule<Puzzle, Solution, Move, PlayState>,
  seeds: readonly string[],
  opts?: Omit<GenerateOptions, 'seed'>,
): void {
  for (const seed of seeds) {
    const generated = module.generate({ difficulty: 'medium', ...opts, seed });
    expect(module.isUnique(generated.puzzle), `expected unique puzzle for seed ${seed}`).toBe(true);
    expect(module.solve(generated.puzzle, 2).length).toBe(1);
  }
}

/**
 * Assert generation is byte-identical across calls for the same seed.
 */
export function assertDeterministic<Puzzle, Solution, Move, PlayState>(
  module: GameModule<Puzzle, Solution, Move, PlayState>,
  seed: string,
  opts?: Omit<GenerateOptions, 'seed'>,
): void {
  const base = { difficulty: 'medium' as const, ...opts, seed };
  const a = module.generate(base);
  const b = module.generate(base);
  expect(module.encode(a.puzzle)).toBe(module.encode(b.puzzle));
}

/**
 * Snapshot helper for golden generator output.
 */
export function goldenSnapshot<T>(value: T): void {
  expect(value).toMatchSnapshot();
}
