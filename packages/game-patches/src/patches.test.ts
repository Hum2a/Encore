import { describe, expect, it } from 'vitest';
import { patchesGameModule } from './patches-game-module.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { encode, decode } from './encode.js';
import { isUnique, solve } from './solver.js';
import { rectsEqual } from './rect.js';

describe('patchesGameModule', () => {
  it('is deterministic for the same seed', () => {
    const a = patchesGameModule.generate({ seed: 'patches-det-1', difficulty: 'easy' });
    const b = patchesGameModule.generate({ seed: 'patches-det-1', difficulty: 'easy' });
    expect(encode(a.puzzle)).toBe(encode(b.puzzle));
    expect(a.solution.regions).toEqual(b.solution.regions);
  });

  it('produces unique puzzles for sampled seeds', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let i = 0; i < 6; i++) {
        const { puzzle } = patchesGameModule.generate({
          seed: `patches-uniq-${difficulty}-${i}`,
          difficulty,
        });
        expect(isUnique(puzzle)).toBe(true);
        expect(solve(puzzle, 2)).toHaveLength(1);
      }
    }
  });

  it('round-trips encode/decode', () => {
    const { puzzle } = patchesGameModule.generate({ seed: 'patches-enc-1', difficulty: 'medium' });
    expect(decode(encode(puzzle))).toEqual(puzzle);
  });

  it('golden snapshot for fixed easy seed', () => {
    const { puzzle } = patchesGameModule.generate({
      seed: 'patches-golden-v1',
      difficulty: 'easy',
    });
    expect(encode(puzzle)).toMatchInlineSnapshot(
      `"P1|5|4:3:t;5:5:t;8:3:t;11:1:s;1:2:w;24:2:t;23:2:t;22:3:t;16:2:t;7:2:w"`,
    );
  });

  it('play: setRect / undo / reset / solve via hints', () => {
    const { puzzle, solution } = patchesGameModule.generate({
      seed: 'patches-play-1',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle);

    const first = applyMove(state, {
      type: 'setRect',
      clueIndex: 0,
      rect: solution.regions[0]!,
    });
    expect(first.valid).toBe(true);
    state = first.state;

    const undone = applyMove(state, { type: 'undo' });
    expect(undone.valid).toBe(true);
    expect(undone.state.regions[0]).toBeNull();
    state = undone.state;

    for (let i = 0; i < solution.regions.length; i++) {
      const r = applyMove(state, {
        type: 'setRect',
        clueIndex: i,
        rect: solution.regions[i]!,
      });
      expect(r.valid).toBe(true);
      state = r.state;
    }
    expect(isSolved(state)).toBe(true);
    expect(state.regions.every((r, i) => r && rectsEqual(r, solution.regions[i]!))).toBe(true);

    const reset = applyMove(state, { type: 'reset' });
    expect(reset.state.regions.every((r) => r == null)).toBe(true);
  });

  it('hint places a correct region', () => {
    const { puzzle, solution } = patchesGameModule.generate({
      seed: 'patches-hint-1',
      difficulty: 'easy',
    });
    const state = initPlay(puzzle);
    const hint = patchesGameModule.hint(state);
    expect(hint).not.toBeNull();
    if (hint?.move.type !== 'setRect') throw new Error('expected setRect');
    expect(rectsEqual(hint.move.rect, solution.regions[hint.move.clueIndex]!)).toBe(true);
  });

  it('rejects overlapping setRect', () => {
    const puzzle = decode('P1|2|0:2:w;1:2:w');
    let state = initPlay(puzzle);
    state = applyMove(state, {
      type: 'setRect',
      clueIndex: 0,
      rect: { r0: 0, c0: 0, r1: 0, c1: 1 },
    }).state;
    const bad = applyMove(state, {
      type: 'setRect',
      clueIndex: 1,
      rect: { r0: 0, c0: 0, r1: 0, c1: 1 },
    });
    expect(bad.valid).toBe(false);
    expect(bad.reason).toBe('overlap');
  });
});
