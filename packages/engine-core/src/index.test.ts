import { describe, expect, it } from 'vitest';
import { ENGINE_CORE_READY } from './index';

describe('@encore/engine-core', () => {
  it('is a stub until Phase 2', () => {
    expect(ENGINE_CORE_READY).toBe(false);
  });
});
