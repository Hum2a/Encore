/** Encore Premium entitlement (server-sourced). */
export type BillingPlan = 'free' | 'premium';

export type BillingSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused'
  | 'none';

export type BillingEntitlement = {
  billingEnabled: boolean;
  plan: BillingPlan;
  status: BillingSubscriptionStatus;
  entitled: boolean;
  trialEndsAt: string | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  /** How Premium was granted, when entitled. */
  source: 'stripe' | 'comp' | 'none';
};

/** Days of Premium access while Stripe status is past_due. */
export const PAST_DUE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export const COMP_PRICE_ID = 'comp';

export function isCompSubscription(
  stripeSubscriptionId: string,
  stripePriceId?: string | null,
): boolean {
  return stripeSubscriptionId.startsWith('comp_') || stripePriceId === COMP_PRICE_ID;
}

export function isPremiumEntitled(
  status: string | null | undefined,
  currentPeriodEndIso?: string | null,
  nowMs = Date.now(),
  opts?: { comp?: boolean },
): boolean {
  if (!status) return false;
  if (status === 'active' || status === 'trialing') {
    // Time-boxed admin comps expire at current_period_end.
    if (opts?.comp && currentPeriodEndIso) {
      const end = Date.parse(currentPeriodEndIso);
      if (!Number.isNaN(end) && nowMs > end) return false;
    }
    return true;
  }
  if (status === 'past_due' && currentPeriodEndIso) {
    const end = Date.parse(currentPeriodEndIso);
    if (!Number.isNaN(end) && nowMs <= end + PAST_DUE_GRACE_MS) return true;
  }
  return false;
}
