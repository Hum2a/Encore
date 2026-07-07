import { describe, expect, it } from 'vitest';
import { POOL_GENERATOR_READY } from './index';

describe('@encore/pool-generator', () => {
  it('is a stub until Wend (P7)', () => {
    expect(POOL_GENERATOR_READY).toBe(false);
  });
});
