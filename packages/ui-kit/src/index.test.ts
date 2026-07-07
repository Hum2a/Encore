import { describe, expect, it } from 'vitest';
import { UI_KIT_READY } from './index';

describe('@encore/ui-kit', () => {
  it('is a stub until Phase 3', () => {
    expect(UI_KIT_READY).toBe(false);
  });
});
