import { describe, expect, it } from 'vitest';
import { summarizeDailyPuzzle } from './daily-preview.js';

describe('summarizeDailyPuzzle', () => {
  it('joins Glyph answers and Weave words', () => {
    expect(summarizeDailyPuzzle('glyph', { answers: ['CRANE', 'SLATE'] })).toBe('CRANE SLATE');
    expect(summarizeDailyPuzzle('weave', { words: ['CAT', 'TREE'] })).toBe('CAT, TREE');
  });

  it('describes grid puzzles', () => {
    expect(
      summarizeDailyPuzzle('stitch', { rows: 5, cols: 5, waypoints: [{}, {}, {}] }),
    ).toBe('5x5, 3 clues');
    expect(summarizeDailyPuzzle('quilt', { rows: 6, cols: 6, clues: [{}, {}] })).toBe(
      '6x6, 2 clues',
    );
    expect(summarizeDailyPuzzle('lattice', { givens: [1, 0, 2, 0] })).toBe('6x6, 2 givens');
  });
});
