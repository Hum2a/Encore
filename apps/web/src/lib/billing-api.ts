import type { BillingEntitlement } from '@encore/shared';
import { apiUrl } from './session.js';

export async function fetchEntitlement(): Promise<BillingEntitlement> {
  const res = await fetch(`${apiUrl}/v1/billing/entitlement`, { credentials: 'include' });
  if (!res.ok) {
    return {
      billingEnabled: false,
      plan: 'free',
      status: 'none',
      entitled: false,
      trialEndsAt: null,
      renewsAt: null,
      cancelAtPeriodEnd: false,
      source: 'none',
    };
  }
  return (await res.json()) as BillingEntitlement;
}

export async function startPremiumCheckout(): Promise<string> {
  const res = await fetch(`${apiUrl}/v1/billing/checkout`, {
    method: 'POST',
    credentials: 'include',
  });
  const body = (await res.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
    code?: string;
  };
  if (res.status === 409 && body.code === 'ALREADY_SUBSCRIBED') {
    const portal = await openBillingPortal();
    return portal;
  }
  if (!res.ok || !body.url) throw new Error(body.error || 'Could not start checkout');
  return body.url;
}

export async function openBillingPortal(): Promise<string> {
  const res = await fetch(`${apiUrl}/v1/billing/portal`, {
    method: 'POST',
    credentials: 'include',
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) throw new Error(body.error || 'Could not open billing portal');
  return body.url;
}
