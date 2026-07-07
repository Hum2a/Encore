import { describe, expect, it } from 'vitest';
import { ENGINE_CORE_EXPORTS } from './smoke.js';

describe('@encore/engine-core', () => {
  it('exports the public engine surface', () => {
    expect(ENGINE_CORE_EXPORTS).toContain('makeRng');
    expect(ENGINE_CORE_EXPORTS).toContain('makeUnique');
    expect(ENGINE_CORE_EXPORTS).toContain('GameModule');
  });
});
