import { describe, expect, it } from 'vitest';
import type { BillingEntitlement } from '@encore/shared';
import { canManageSubscription, monthlyPrice, subscriptionDescription } from './billing-display.js';
const free: BillingEntitlement = {
  billingEnabled: true,
  plan: 'free',
  status: 'none',
  entitled: false,
  source: 'none',
  trialEndsAt: null,
  renewsAt: null,
  cancelAtPeriodEnd: false,
};
describe('billing display', () => {
  it('formats the actual Stripe price rather than a hardcoded amount', () => {
    expect(
      monthlyPrice({
        billingEnabled: true,
        trialDays: 7,
        monthly: { amount: 249, currency: 'gbp', interval: 'month', intervalCount: 1 },
      }),
    ).toBe('£2.49');
    expect(monthlyPrice({ billingEnabled: false, trialDays: 7, monthly: null })).toBeNull();
  });
  it('separates complimentary access from Stripe management', () => {
    const comp = { ...free, source: 'comp' as const, entitled: true, status: 'active' as const };
    expect(subscriptionDescription(comp)).toContain('Complimentary');
    expect(canManageSubscription(comp)).toBe(false);
  });
  it('shows the end date for a cancelled renewal and a recovery path for failed payments', () => {
    expect(
      subscriptionDescription({
        ...free,
        entitled: true,
        cancelAtPeriodEnd: true,
        renewsAt: '2026-11-17T00:00:00Z',
      }),
    ).toContain('17 Nov 2026');
    expect(subscriptionDescription({ ...free, status: 'past_due' })).toContain(
      'payment needs attention',
    );
    expect(canManageSubscription({ ...free, status: 'unpaid' })).toBe(true);
  });
});
