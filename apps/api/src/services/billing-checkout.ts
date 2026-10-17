import type Stripe from 'stripe';
import type { BillingOffer } from '@encore/shared';
import { TRIAL_DAYS } from '../lib/stripe.js';

export function publicOffer(price: Stripe.Price): BillingOffer {
  if (
    !price.active ||
    price.type !== 'recurring' ||
    price.recurring?.interval !== 'month' ||
    price.recurring.interval_count !== 1 ||
    price.recurring.usage_type === 'metered' ||
    price.unit_amount == null
  ) {
    throw new Error('Premium requires an active fixed monthly Stripe price.');
  }
  return {
    billingEnabled: true,
    trialDays: TRIAL_DAYS,
    monthly: {
      amount: price.unit_amount,
      currency: price.currency,
      interval: 'month',
      intervalCount: 1,
    },
  };
}

export function checkoutParams(input: {
  customerId: string;
  userId: string;
  priceId: string;
  origin: string;
  trialEligible: boolean;
}): Stripe.Checkout.SessionCreateParams {
  return {
    mode: 'subscription',
    customer: input.customerId,
    client_reference_id: input.userId,
    success_url: `${input.origin}/premium?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.origin}/premium?checkout=cancel`,
    line_items: [{ price: input.priceId, quantity: 1 }],
    payment_method_collection: 'always',
    subscription_data: {
      ...(input.trialEligible
        ? {
            trial_period_days: TRIAL_DAYS,
            trial_settings: { end_behavior: { missing_payment_method: 'cancel' as const } },
          }
        : {}),
      metadata: { userId: input.userId, product: 'encore-premium' },
    },
    metadata: { userId: input.userId, product: 'encore-premium', priceId: input.priceId },
  };
}

export function blocksNewCheckout(status: Stripe.Subscription.Status): boolean {
  return status !== 'canceled' && status !== 'incomplete_expired';
}

export function isEncoreSubscription(
  sub: Stripe.Subscription,
  priceId: string | undefined,
): boolean {
  return (
    sub.metadata?.product === 'encore-premium' ||
    Boolean(priceId && sub.items?.data.some((item) => item.price.id === priceId))
  );
}
