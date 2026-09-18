import { describe, expect, it } from 'vitest';
import { finishedPlayCounts, guessHistogramFromRows } from './stats.js';

describe('finishedPlayCounts', () => {
  it('counts completed and failed, ignores started', () => {
    expect(
      finishedPlayCounts([
        { status: 'started' },
        { status: 'completed' },
        { status: 'failed' },
        { status: 'completed' },
      ]),
    ).toEqual({ plays: 3, wins: 2 });
  });
});

describe('guessHistogramFromRows', () => {
  it('buckets completed move counts', () => {
    expect(
      guessHistogramFromRows([
        { status: 'completed', moves: 3 },
        { status: 'completed', moves: 3 },
        { status: 'completed', moves: 1 },
        { status: 'failed', moves: 6 },
        { status: 'started', moves: 2 },
      ]),
    ).toEqual([1, 0, 2]);
  });

  it('returns empty when no completed guesses', () => {
    expect(guessHistogramFromRows([{ status: 'failed', moves: 6 }])).toEqual([]);
  });
});
