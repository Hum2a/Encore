import { describe, expect, it } from 'vitest';
import { generatePoolEntries, validatePoolEntry, POOL_GENERATOR_READY } from './index.js';

describe('pool-generator', () => {
  it('is ready', () => {
    expect(POOL_GENERATOR_READY).toBe(true);
  });

  it('generates unique validated entries', () => {
    const entries = generatePoolEntries({ difficulty: 'easy', count: 2, seedPrefix: 'test-pool' });
    expect(entries).toHaveLength(2);
    for (const e of entries) {
      expect(validatePoolEntry(e)).toBe(true);
      expect(e.gameId).toBe('weave');
    }
  });
});
