import { describe, expect, it } from 'vitest';
import { makeUnique } from './make-unique.js';
import { stubGameModule, stubStrategy } from '../testing/stub-game.js';

describe('makeUnique', () => {
  it('returns puzzles with exactly one solution', () => {
    const seeds = Array.from({ length: 20 }, (_, i) => `unique:${i}`);
    for (const seed of seeds) {
      const { puzzle } = makeUnique(stubGameModule, stubStrategy, {
        seed,
        difficulty: 'medium',
      });
      expect(stubGameModule.solve(puzzle, 2).length).toBe(1);
    }
  });

  it('throws when budget is exhausted', () => {
    const tinyStrategy = {
      ...stubStrategy,
      deriveClues: () => ({ min: 1, max: 3, excluded: [1, 2, 3] }),
    };
    expect(() =>
      makeUnique(stubGameModule, tinyStrategy, { seed: 'bad', difficulty: 'easy' }, { budget: 2 }),
    ).toThrow(/exhausted budget/);
  });
});
