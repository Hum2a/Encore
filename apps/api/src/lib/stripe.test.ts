import { describe, expect, it } from 'vitest';
import { TRIAL_DAYS, subscriptionIdFrom } from './stripe.js';

describe('Stripe billing constants', () => {
  it('uses a 7-day trial', () => {
    expect(TRIAL_DAYS).toBe(7);
  });
  it('reads current invoice parents and legacy subscription references', () => {
    expect(
      subscriptionIdFrom({ parent: { subscription_details: { subscription: 'sub_current' } } }),
    ).toBe('sub_current');
    expect(subscriptionIdFrom({ subscription: { id: 'sub_legacy' } })).toBe('sub_legacy');
    expect(subscriptionIdFrom({})).toBeNull();
  });
});
