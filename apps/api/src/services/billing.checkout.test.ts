import { describe, expect, it } from 'vitest';
import type Stripe from 'stripe';
import { blocksNewCheckout, checkoutParams, publicOffer } from './billing-checkout.js';
const input = {
  customerId: 'cus_test',
  userId: 'user-1',
  priceId: 'price_test',
  origin: 'https://encore.casa',
  trialEligible: true,
};
describe('Premium Checkout', () => {
  it('adds a trial only for eligible accounts and uses a verifiable return URL', () => {
    const params = checkoutParams(input);
    expect(params.subscription_data?.trial_period_days).toBe(7);
    expect(params.payment_method_collection).toBe('always');
    expect(params.success_url).toContain('session_id={CHECKOUT_SESSION_ID}');
    expect(params).not.toHaveProperty('payment_method_types');
    expect(checkoutParams({ ...input, trialEligible: false }).subscription_data).not.toHaveProperty(
      'trial_period_days',
    );
  });
  it('prevents duplicate subscriptions even when payment is incomplete or paused', () => {
    for (const status of [
      'active',
      'trialing',
      'past_due',
      'unpaid',
      'incomplete',
      'paused',
    ] as const)
      expect(blocksNewCheckout(status)).toBe(true);
    expect(blocksNewCheckout('canceled')).toBe(false);
    expect(blocksNewCheckout('incomplete_expired')).toBe(false);
  });
  it('publishes the configured Stripe price and rejects unsupported billing schedules', () => {
    const price = {
      active: true,
      type: 'recurring',
      unit_amount: 199,
      currency: 'gbp',
      recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
    } as Stripe.Price;
    expect(publicOffer(price)).toMatchObject({
      trialDays: 7,
      monthly: { amount: 199, currency: 'gbp' },
    });
    expect(() => publicOffer({ ...price, active: false })).toThrow();
    expect(() =>
      publicOffer({ ...price, recurring: { ...price.recurring!, interval: 'year' } }),
    ).toThrow();
  });
});
