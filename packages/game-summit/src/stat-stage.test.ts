import { describe, expect, it } from 'vitest';
import { statStageMultiplier } from './stat-calc.js';

describe('displayed stat stage multipliers', () => {
  it('distinguishes early generation accuracy rules from modern rules', () => {
    expect(statStageMultiplier('accuracy', 1, 1)).toBe(1.5);
    expect(statStageMultiplier('accuracy', 1, 2)).toBe(1.33);
    expect(statStageMultiplier('accuracy', 1, 3)).toBeCloseTo(4 / 3);
    expect(statStageMultiplier('spe', -1, 1)).toBe(0.66);
    expect(statStageMultiplier('spe', -1, 3)).toBeCloseTo(2 / 3);
  });
  it('bounds stages and handles both directions and neutral stages', () => {
    expect(statStageMultiplier('atk', 8, 3)).toBe(4);
    expect(statStageMultiplier('atk', -8, 3)).toBe(0.25);
    expect(statStageMultiplier('evasion', -2, 3)).toBe(0.6);
    expect(statStageMultiplier('def', 0, 9)).toBe(1);
  });
});
