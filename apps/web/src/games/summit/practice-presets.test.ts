import { describe, expect, it } from 'vitest';
import { summitPracticeNeedsPicker, summitPracticePresetUrl } from './practice-presets.js';

describe('summitPracticeNeedsPicker', () => {
  it('is true only for a bare practice route', () => {
    expect(summitPracticeNeedsPicker(new URLSearchParams())).toBe(true);
    expect(summitPracticeNeedsPicker(new URLSearchParams('token=abc'))).toBe(false);
    expect(summitPracticeNeedsPicker(new URLSearchParams('seed=e2e'))).toBe(false);
    expect(summitPracticeNeedsPicker(new URLSearchParams('today=2026-11-01'))).toBe(false);
    expect(summitPracticeNeedsPicker(new URLSearchParams('preset=counter-types&token=x'))).toBe(
      false,
    );
  });
});

describe('summitPracticePresetUrl', () => {
  it('builds preset links', () => {
    expect(summitPracticePresetUrl('summit', 'today', '2026-11-02')).toBe(
      '/summit/practice?today=2026-11-02',
    );
    const hard = summitPracticePresetUrl('summit', 'random-hard', '2026-11-02');
    expect(hard).toMatch(/^\/summit\/practice\?difficulty=hard&token=/);
    const counter = summitPracticePresetUrl('summit', 'counter-types', '2026-11-02');
    expect(counter).toMatch(/^\/summit\/practice\?preset=counter-types&token=/);
  });
});
