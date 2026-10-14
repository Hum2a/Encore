import { describe, expect, it } from 'vitest';
import { averageTurns, percentileFromBuckets, scoreBucket } from './summit-stats.js';

const buckets = (entries: Record<number, number>) =>
  Array.from({ length: 21 }, (_, i) => entries[i] ?? 0);

describe('scoreBucket', () => {
  it('uses 50-point buckets with 1000 on its own', () => {
    expect(scoreBucket(0)).toBe(0);
    expect(scoreBucket(49)).toBe(0);
    expect(scoreBucket(50)).toBe(1);
    expect(scoreBucket(736)).toBe(14);
    expect(scoreBucket(999)).toBe(19);
    expect(scoreBucket(1000)).toBe(20);
  });
});

describe('percentileFromBuckets', () => {
  it('is the share of other battles that scored lower', () => {
    // 4 battles below 700, the caller at 736, nobody above.
    expect(percentileFromBuckets(buckets({ 2: 4, 14: 1 }), 736)).toBe(100);
    // Caller lowest of five.
    expect(percentileFromBuckets(buckets({ 2: 1, 14: 4 }), 120)).toBe(0);
    // Ties in the caller's bucket count half.
    expect(percentileFromBuckets(buckets({ 14: 3 }), 736)).toBe(50);
  });

  it('is 100 for the only battle of the day', () => {
    expect(percentileFromBuckets(buckets({ 14: 1 }), 736)).toBe(100);
  });
});

describe('averageTurns', () => {
  it('is the mean final turn to one decimal place', () => {
    expect(averageTurns('55', 3)).toBe(18.3);
    expect(averageTurns(40, 2)).toBe(20);
  });

  it('is null with no plays or a bad total', () => {
    expect(averageTurns(0, 0)).toBeNull();
    expect(averageTurns('x', 2)).toBeNull();
  });
});
