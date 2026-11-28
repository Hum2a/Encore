import {
  summitGameModule,
  summitProgressScore,
  type SummitMove,
  type SummitPlayState,
} from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import { computePlayProgressScore, summitProgressScoreLite } from './progress-score.js';

describe('computePlayProgressScore', () => {
  it('scores Kinship and Grove guesses and hints and prioritizes terminal rounds', () => {
    expect(
      computePlayProgressScore('kinship', { guesses: [{}, {}], hints: ['1'], status: 'playing' }),
    ).toBe(21);
    expect(
      computePlayProgressScore('grove', { guesses: [{}, {}], hints: ['1'], status: 'playing' }),
    ).toBe(21);
    expect(computePlayProgressScore('kinship', { guesses: [], hints: [], status: 'lost' })).toBe(
      1000,
    );
    expect(computePlayProgressScore('pokeguess', { guesses: ['a', 'b'], won: false })).toBe(20);
    expect(computePlayProgressScore('pokeguess', { guesses: ['a'], won: true })).toBe(1010);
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
    expect(computePlayProgressScore('meld', { merges: 4 })).toBe(4);
    expect(computePlayProgressScore('meld', {})).toBe(0);
  });

  it('returns 0 for unknown', () => {
    expect(computePlayProgressScore('stub', {})).toBe(0);
  });

  it('scores Summit exactly like the package (finished > started > lead, then turns)', () => {
    const puzzle = summitGameModule.generate({ seed: 'score-parity', difficulty: 'medium' }).puzzle;
    const states: SummitPlayState[] = [summitGameModule.init(puzzle)];
    const moves: SummitMove[] = [{ type: 'lead', idx: 2 }, { type: 'start' }, { type: 'forfeit' }];
    for (const move of moves) {
      states.push(summitGameModule.applyMove(states[states.length - 1]!, move).state);
    }
    for (const state of states) {
      expect(summitProgressScoreLite(state)).toBe(summitProgressScore(state));
      expect(computePlayProgressScore('summit', state)).toBe(summitProgressScore(state));
    }
    expect(computePlayProgressScore('summit', null)).toBe(0);
  });
});
