import { describe, expect, it } from 'vitest';
import { mergeReports, runFuzz } from './fuzz.js';

describe('summit fuzz', () => {
  it('plays a small sample cleanly (CI runs 500, nightly 10,000)', { timeout: 120_000 }, () => {
    const report = runFuzz({ battles: 12 });
    expect(report.failures).toEqual([]);
    expect(report.unknownKinds).toEqual({});
    expect(report.battles).toBe(12);
    expect(report.outcomes.won + report.outcomes.lost + report.outcomes.tie).toBe(12);
    expect(report.turns.max).toBeLessThanOrEqual(500);
  });

  it('is deterministic and splits across workers', { timeout: 120_000 }, () => {
    const whole = runFuzz({ battles: 4, start: 100 });
    const parts = mergeReports(
      runFuzz({ battles: 2, start: 100 }),
      runFuzz({ battles: 2, start: 102 }),
    );
    expect(parts).toEqual(whole);
  });
});
