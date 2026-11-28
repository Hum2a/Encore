import { describe, expect, it } from 'vitest';
import { summarizeDailyPuzzle } from './daily-preview.js';

describe('summarizeDailyPuzzle', () => {
  it('joins Glyph answers and Weave words', () => {
    expect(summarizeDailyPuzzle('glyph', { answers: ['CRANE', 'SLATE'] })).toBe('CRANE SLATE');
    expect(summarizeDailyPuzzle('weave', { words: ['CAT', 'TREE'] })).toBe('CAT, TREE');
  });

  it('describes grid puzzles', () => {
    expect(summarizeDailyPuzzle('stitch', { rows: 5, cols: 5, waypoints: [{}, {}, {}] })).toBe(
      '5x5, 3 clues',
    );
    expect(summarizeDailyPuzzle('quilt', { rows: 6, cols: 6, clues: [{}, {}] })).toBe(
      '6x6, 2 clues',
    );
    expect(summarizeDailyPuzzle('lattice', { givens: [1, 0, 2, 0] })).toBe('6x6, 2 givens');
    expect(summarizeDailyPuzzle('polar', { size: 6, givens: [1, 0, 2] })).toBe('6x6, 2 givens');
    expect(summarizeDailyPuzzle('rung', { start: 'COLD', end: 'WARM' })).toBe('COLD to WARM');
    expect(summarizeDailyPuzzle('needle', { members: ['Oak', 'Pine'] })).toBe('Oak, Pine');
    expect(
      summarizeDailyPuzzle('meld', {
        size: 3,
        cells: [{}, {}, null, {}, null, null, null, null, null],
      }),
    ).toBe('3x3, 3 tiles');
  });
});
