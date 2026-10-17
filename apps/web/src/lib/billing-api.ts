import type { BillingEntitlement, BillingOffer } from '@encore/shared';
import { apiUrl, ensureSession } from './session.js';

export async function fetchEntitlement(): Promise<BillingEntitlement> {
  let res = await fetch(`${apiUrl}/v1/billing/entitlement`, { credentials: 'include' });
  if (res.status === 401) {
    await ensureSession();
    res = await fetch(`${apiUrl}/v1/billing/entitlement`, { credentials: 'include' });
  }
  if (!res.ok) throw new Error('Could not check Premium access. Please try again.');
  return (await res.json()) as BillingEntitlement;
}

export async function fetchBillingOffer(): Promise<BillingOffer> {
  const res = await fetch(`${apiUrl}/v1/billing/offer`, { credentials: 'include' });
  if (!res.ok) throw new Error('Could not load pricing. Please try again.');
  return (await res.json()) as BillingOffer;
}

export async function confirmPremiumCheckout(sessionId: string): Promise<BillingEntitlement> {
  const res = await fetch(`${apiUrl}/v1/billing/checkout/confirm`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new Error('We could not confirm Premium yet. You can retry safely.');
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
