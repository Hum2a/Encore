import { describe, expect, it } from 'vitest';
import { makeRng } from './make-rng.js';

describe('makeRng', () => {
  it('is deterministic for the same seed', () => {
    const a = makeRng('test-seed');
    const b = makeRng('test-seed');
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('differs across seeds', () => {
    const a = makeRng('seed-a');
    const b = makeRng('seed-b');
    expect(a.next()).not.toBe(b.next());
  });

  it('int stays within bounds', () => {
    const rng = makeRng('bounds');
    for (let i = 0; i < 200; i++) {
      const n = rng.int(3, 9);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(9);
    }
  });

  it('pick and shuffle are deterministic', () => {
    const a = makeRng('pick-test');
    const b = makeRng('pick-test');
    expect(a.pick([1, 2, 3, 4])).toBe(b.pick([1, 2, 3, 4]));

    const s1 = makeRng('shuffle');
    const s2 = makeRng('shuffle');
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(s1.shuffle(items)).toEqual(s2.shuffle(items));
  });
});
