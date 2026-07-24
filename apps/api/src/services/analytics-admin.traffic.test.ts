import { describe, expect, it } from 'vitest';
import { computeEngagementRate } from './analytics-admin.js';

describe('computeEngagementRate', () => {
  it('returns 0 when there are no visitors', () => {
    expect(computeEngagementRate(0, 0)).toBe(0);
    expect(computeEngagementRate(0, 5)).toBe(0);
  });

  it('returns engaged / unique', () => {
    expect(computeEngagementRate(100, 25)).toBe(0.25);
    expect(computeEngagementRate(4, 1)).toBe(0.25);
    expect(computeEngagementRate(10, 10)).toBe(1);
  });
});
