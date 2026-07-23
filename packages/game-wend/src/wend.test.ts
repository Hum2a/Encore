import { describe, expect, it } from 'vitest';
import { decode, encode } from './encode.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { isUnique, isValidSolution, solve } from './solver.js';
import { wendGameModule } from './wend-game-module.js';

describe('wend engine', () => {
  it('generates a unique easy puzzle deterministically', () => {
    const a = wendGameModule.generate({ seed: 'wend-test-easy-1', difficulty: 'easy' });
    const b = wendGameModule.generate({ seed: 'wend-test-easy-1', difficulty: 'easy' });
    expect(a.puzzle).toEqual(b.puzzle);
    expect(a.puzzle.rows).toBe(4);
    expect(a.puzzle.cols).toBe(4);
    expect(a.puzzle.letters).toHaveLength(16);
    expect(isUnique(a.puzzle)).toBe(true);
    expect(isValidSolution(a.puzzle, a.solution)).toBe(true);
    expect(solve(a.puzzle, 2)).toHaveLength(1);
  });

  it('round-trips encode/decode', () => {
    const { puzzle } = wendGameModule.generate({ seed: 'wend-encode-1', difficulty: 'easy' });
    const again = decode(encode(puzzle));
    expect(again).toEqual(puzzle);
  });

  it('play commits words and solves', () => {
    const { puzzle, solution } = wendGameModule.generate({
      seed: 'wend-play-1',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle);
    for (const { path } of solution.paths) {
      for (const cell of path) {
        const result = applyMove(state, { type: 'extend', to: cell });
        expect(result.valid).toBe(true);
        state = result.state;
      }
    }
    expect(isSolved(state)).toBe(true);
    expect(wendGameModule.isSolved(state)).toBe(true);
  });

  it('rejects illegal diagonal extend', () => {
    const { puzzle } = wendGameModule.generate({ seed: 'wend-illegal-1', difficulty: 'easy' });
    let state = initPlay(puzzle);
    // Start at 0 if legal
    const start = wendGameModule.applyMove(state, { type: 'extend', to: 0 });
    if (!start.valid) return;
    state = start.state;
    if (state.activePath.length === 0) return; // committed single-letter — skip
    const diag = wendGameModule.applyMove(state, { type: 'extend', to: puzzle.cols + 1 });
    if (state.activePath[0] === 0 && puzzle.cols > 1) {
      // cell cols+1 is diagonal from 0
      expect(diag.valid).toBe(false);
    }
  });
});
