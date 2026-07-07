import { describe, expect, it } from 'vitest';
import { stubGameModule } from './stub-game.js';
import { assertDeterministic, assertUnique } from './test-kit.js';

describe('stubGameModule', () => {
  const seeds = ['stub:practice:a', 'stub:practice:b', 'stub:practice:c'];

  it('generates unique puzzles', () => {
    assertUnique(stubGameModule, seeds, { difficulty: 'medium' });
  });

  it('is deterministic per seed', () => {
    for (const seed of seeds) {
      assertDeterministic(stubGameModule, seed, { difficulty: 'easy' });
    }
  });

  it('hints return the forced move when one candidate remains', () => {
    const { puzzle } = stubGameModule.generate({ seed: 'stub:hint', difficulty: 'easy' });
    const state = stubGameModule.init(puzzle);
    const hint = stubGameModule.hint(state);
    expect(hint).not.toBeNull();
    const result = stubGameModule.applyMove(state, hint!.move);
    expect(result.solved).toBe(true);
  });
});
