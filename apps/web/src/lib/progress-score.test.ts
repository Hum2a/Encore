import { describe, expect, it } from 'vitest';
import { computePlayProgressScore } from './progress-score.js';

describe('computePlayProgressScore', () => {
  it('scores Kinship guesses and hints and prioritizes terminal rounds', () => {
    expect(
      computePlayProgressScore('kinship', { guesses: [{}, {}], hints: ['1'], status: 'playing' }),
    ).toBe(21);
    expect(computePlayProgressScore('kinship', { guesses: [], hints: [], status: 'lost' })).toBe(
      1000,
    );
  });
  it('scores stitch by path length', () => {
    expect(computePlayProgressScore('stitch', { path: [0, 1, 2] })).toBe(3);
  });

  it('scores weave by completed + active cells', () => {
    expect(
      computePlayProgressScore('weave', {
        completed: [{ path: [1, 2] }],
        activePath: [3],
      }),
    ).toBe(3);
  });

  it('scores quilt by region area', () => {
    expect(
      computePlayProgressScore('quilt', {
        regions: [{ r0: 0, c0: 0, r1: 1, c1: 2 }, null],
      }),
    ).toBe(6);
  });

  it('scores lattice by filled cells and notes', () => {
    expect(
      computePlayProgressScore('lattice', {
        board: [1, 0, 2, 0],
        notes: [0b111, 0, 0, 0],
      }),
    ).toBe(2 * 10 + 3);
  });

  it('scores glyph by submitted guesses and draft', () => {
    expect(
      computePlayProgressScore('glyph', {
        guesses: ['CRANE', 'SLATE'],
        draft: 'AB',
      }),
    ).toBe(22);
    expect(computePlayProgressScore('glyph-duo', { guesses: ['CRANE'], draft: '' })).toBe(10);
  });

  it('scores polar, crest, rung, and needle boards', () => {
    expect(computePlayProgressScore('polar', { board: [1, 0, 2] })).toBe(2);
    expect(computePlayProgressScore('crest', { board: [1, 0, 1] })).toBe(2);
    expect(computePlayProgressScore('rung', { words: ['COLD', 'CORD', '', 'WARM'] })).toBe(4);
    expect(computePlayProgressScore('needle', { eliminated: [1, 2], picked: 0 })).toBe(12);
  });

  it('returns 0 for unknown', () => {
    expect(computePlayProgressScore('stub', {})).toBe(0);
  });
});
