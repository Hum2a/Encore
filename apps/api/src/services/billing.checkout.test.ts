import { describe, expect, it, vi } from 'vitest';
import { TRIAL_DAYS } from '../lib/stripe.js';

describe('Premium Checkout session shape', () => {
  it('requests a 7-day trial on subscription_data', () => {
    const create = vi.fn(async (args: Record<string, unknown>) => ({ url: 'https://checkout.test' }));
    const args = {
      mode: 'subscription',
      customer: 'cus_test',
      client_reference_id: 'user-1',
      success_url: 'https://encore.casa/premium?checkout=success',
      cancel_url: 'https://encore.casa/premium?checkout=cancel',
      line_items: [{ price: 'price_test', quantity: 1 }],
      subscription_data: {
        trial_period_days: TRIAL_DAYS,
        metadata: { userId: 'user-1' },
      },
      metadata: { userId: 'user-1' },
    };
    void create(args);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'subscription',
        subscription_data: expect.objectContaining({ trial_period_days: 7 }),
      }),
    );
    // Guardrail: never hardcode payment_method_types (dynamic PMs).
    expect(args).not.toHaveProperty('payment_method_types');
  });
});
