import Stripe from 'stripe';
import type { ApiEnv } from '../env.js';

/** Free trial length for new Encore Premium Checkout sessions. */
export const TRIAL_DAYS = 7;

export function createStripe(env: ApiEnv): Stripe {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error('STRIPE_SECRET_KEY is not configured');
  return new Stripe(key, {
    apiVersion: '2026-06-24.dahlia',
    typescript: true,
  });
}

/** Extract a subscription id from Stripe objects that may nest it differently by API version. */
export function subscriptionIdFrom(obj: {
  subscription?: string | { id?: string } | null;
  parent?: {
    subscription_details?: { subscription?: string | { id?: string } | null } | null;
  } | null;
}): string | null {
  const sub = obj.parent?.subscription_details?.subscription ?? obj.subscription;
  if (!sub) return null;
  if (typeof sub === 'string') return sub;
  return sub.id ?? null;
}
