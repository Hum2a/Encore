import type { BillingEntitlement, BillingOffer } from '@encore/shared';

export function monthlyPrice(offer: BillingOffer): string | null {
  if (!offer.monthly) return null;
  // Stripe represents GBP and other supported two-decimal currencies in minor units.
  const formatter = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: offer.monthly.currency.toUpperCase(),
  });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(offer.monthly.amount / 10 ** digits);
}

function dateLabel(value: string | null): string | null {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function subscriptionDescription(e: BillingEntitlement): string {
  const end = dateLabel(e.renewsAt);
  if (e.source === 'comp' && e.entitled)
    return end ? `Complimentary Premium until ${end}.` : 'Complimentary Premium, gifted by Encore.';
  if (e.cancelAtPeriodEnd && e.entitled)
    return end
      ? `Premium stays active until ${end}. Your subscription will not renew.`
      : 'Premium is active until your current period ends. It will not renew.';
  if (e.status === 'past_due')
    return 'Your payment needs attention. Update your payment method to keep Premium.';
  if (e.status === 'trialing' && e.entitled)
    return `Your Premium trial is active${dateLabel(e.trialEndsAt) ? ` until ${dateLabel(e.trialEndsAt)}` : ''}.`;
  if (e.entitled)
    return end ? `Premium is active. Next renewal: ${end}.` : 'Encore Premium is active.';
  if (e.status === 'paused') return 'Your subscription is paused. Open billing to review it.';
  if (e.status === 'unpaid' || e.status === 'incomplete')
    return 'Your subscription needs attention before Premium can be unlocked.';
  if (e.status === 'canceled')
    return 'Your subscription has ended. Your free games and saved progress are still here.';
  return 'You are on Encore Free. Your daily games, archive and curated catalogue are included.';
}

export function canManageSubscription(e: BillingEntitlement): boolean {
  return (
    e.canManageBilling ??
    (e.source !== 'comp' &&
      (e.entitled || ['past_due', 'paused', 'unpaid', 'incomplete', 'canceled'].includes(e.status)))
  );
}
