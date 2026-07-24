import { describe, expect, it } from 'vitest';
import { patchesGameModule } from './patches-game-module.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { encode, decode } from './encode.js';
import { MIN_REGION_AREA } from './generate.js';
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
        for (const clue of puzzle.clues) {
          if (clue.size != null) expect(clue.size).toBeGreaterThanOrEqual(MIN_REGION_AREA);
        }
      }
    }
  });

  it('never emits size-1 regions or clues', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let i = 0; i < 12; i++) {
        const { puzzle, solution } = patchesGameModule.generate({
          seed: `patches-minarea-${difficulty}-${i}`,
          difficulty,
        });
        for (const rect of solution.regions) {
          const area = (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
          expect(area).toBeGreaterThanOrEqual(MIN_REGION_AREA);
        }
        expect(puzzle.clues.every((c) => c.size == null || c.size >= MIN_REGION_AREA)).toBe(true);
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
      `"P1|5|4:2:w;24:2:t;14:2:t;10:9:s;18:2:t;1:3:w;6:3:w;8:2:t"`,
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

  it('keeps provisional rects that miss size/shape until solved', () => {
    const puzzle = decode('P1|3|0:4:s;2:2:w;6:3:t');
    let state = initPlay(puzzle);
    // Size-4 square clue, but place a 1×2 provisional — must stick for editing.
    const placed = applyMove(state, {
      type: 'setRect',
      clueIndex: 0,
      rect: { r0: 0, c0: 0, r1: 0, c1: 1 },
    });
    expect(placed.valid).toBe(true);
    expect(placed.state.regions[0]).toEqual({ r0: 0, c0: 0, r1: 0, c1: 1 });
    expect(isSolved(placed.state)).toBe(false);

    // Grow it toward the matching square.
    state = applyMove(placed.state, {
      type: 'setRect',
      clueIndex: 0,
      rect: { r0: 0, c0: 0, r1: 1, c1: 1 },
    }).state;
    expect(state.regions[0]).toEqual({ r0: 0, c0: 0, r1: 1, c1: 1 });
  });
});
