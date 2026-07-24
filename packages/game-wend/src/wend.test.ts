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

  it('does not diagonally append — restarts or rejects', () => {
    const { puzzle } = wendGameModule.generate({ seed: 'wend-illegal-1', difficulty: 'easy' });
    let state = initPlay(puzzle);
    const start = wendGameModule.applyMove(state, { type: 'extend', to: 0 });
    if (!start.valid) return;
    state = start.state;
    if (state.activePath.length === 0) return; // committed single-letter — skip
    const diagCell = puzzle.cols + 1;
    const diag = wendGameModule.applyMove(state, { type: 'extend', to: diagCell });
    if (state.activePath[0] === 0 && puzzle.cols > 1) {
      if (diag.valid) {
        // Legal new start: abandon path, do not append diagonally
        expect(diag.state.activePath).toEqual([diagCell]);
      } else {
        expect(diag.valid).toBe(false);
      }
    }
  });

  it('abandons an incomplete path to start on another cell', () => {
    const { puzzle, solution } = wendGameModule.generate({
      seed: 'wend-restart-1',
      difficulty: 'easy',
    });
    const first = solution.paths[0]!;
    const second = solution.paths.find((p) => p.path[0] !== first.path[0]);
    if (!second || first.path.length < 2) return;

    let state = initPlay(puzzle);
    const a = applyMove(state, { type: 'extend', to: first.path[0]! });
    expect(a.valid).toBe(true);
    state = a.state;
    if (state.activePath.length === 0) return;
    const b = applyMove(state, { type: 'extend', to: first.path[1]! });
    expect(b.valid).toBe(true);
    state = b.state;
    if (state.activePath.length < 2) return;

    const restart = applyMove(state, { type: 'extend', to: second.path[0]! });
    expect(restart.valid).toBe(true);
    expect(restart.state.activePath).toEqual([second.path[0]]);
    expect(restart.state.completed).toEqual(state.completed);
  });
});
