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
};

/** Days of Premium access while Stripe status is past_due. */
export const PAST_DUE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export function isPremiumEntitled(
  status: string | null | undefined,
  currentPeriodEndIso?: string | null,
  nowMs = Date.now(),
): boolean {
  if (!status) return false;
  if (status === 'active' || status === 'trialing') return true;
  if (status === 'past_due' && currentPeriodEndIso) {
    const end = Date.parse(currentPeriodEndIso);
    if (!Number.isNaN(end) && nowMs <= end + PAST_DUE_GRACE_MS) return true;
  }
  return false;
}
