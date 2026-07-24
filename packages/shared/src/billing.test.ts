import { describe, expect, it } from 'vitest';
import { isPremiumEntitled, PAST_DUE_GRACE_MS } from './billing.js';

describe('isPremiumEntitled', () => {
  it('grants active and trialing', () => {
    expect(isPremiumEntitled('active')).toBe(true);
    expect(isPremiumEntitled('trialing')).toBe(true);
  });

  it('denies canceled and missing', () => {
    expect(isPremiumEntitled('canceled')).toBe(false);
    expect(isPremiumEntitled(null)).toBe(false);
  });

  it('allows past_due within grace after period end', () => {
    const now = Date.UTC(2026, 6, 24, 12);
    const periodEnd = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    expect(isPremiumEntitled('past_due', periodEnd, now)).toBe(true);
    const expired = new Date(now - PAST_DUE_GRACE_MS - 1).toISOString();
    expect(isPremiumEntitled('past_due', expired, now)).toBe(false);
  });

  it('expires time-boxed comps after period end', () => {
    const now = Date.UTC(2026, 6, 24, 12);
    const ended = new Date(now - 1000).toISOString();
    expect(isPremiumEntitled('active', ended, now, { comp: true })).toBe(false);
    const future = new Date(now + 86400000).toISOString();
    expect(isPremiumEntitled('active', future, now, { comp: true })).toBe(true);
  });
});
