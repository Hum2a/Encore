import { Hono } from 'hono';
import type { Pool } from '@neondatabase/serverless';
import type Stripe from 'stripe';
import { z } from 'zod';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled, webOrigin } from '../env.js';
import { allowedOrigins } from '../lib/secrets.js';
import { requireDb, requireSession } from '../middleware/session.js';
import { rateLimitAuth } from '../middleware/rate-limit.js';
import { createAuth } from '../auth/auth.js';
import { createStripe, subscriptionIdFrom, TRIAL_DAYS } from '../lib/stripe.js';
import { withAdminDb } from '../db/client.js';
import {
  billingEnabled,
  ensureStripeCustomer,
  getEntitlement,
  getStripeCustomerId,
  processBillingWebhook,
  refreshStripeSubscription,
  writeStripeSubscription,
} from '../services/billing.js';
import {
  blocksNewCheckout,
  checkoutParams,
  publicOffer,
  isEncoreSubscription,
} from '../services/billing-checkout.js';
import { isUserSoftDeleted } from '../services/account.js';

type BillingEnv = { Bindings: ApiEnv; Variables: SessionVariables & { db: Pool } };
const billing = new Hono<BillingEnv>();

// CORS alone does not stop credentialed cross-site POST requests.
for (const path of ['/checkout', '/checkout/confirm', '/portal']) {
  billing.use(path, async (c, next) => {
    const origin = c.req.header('origin');
    if (
      origin
        ? !allowedOrigins(c.env).includes(origin)
        : c.req.header('sec-fetch-site') === 'cross-site'
    )
      return c.json({ error: 'Request origin not allowed' }, 403);
    c.header('Cache-Control', 'no-store');
    await next();
  });
}

billing.get('/offer', async (c) => {
  c.header('Cache-Control', 'no-store');
  if (!accountsEnabled(c.env) || !billingEnabled(c.env))
    return c.json({ billingEnabled: false, trialDays: TRIAL_DAYS, monthly: null });
  const priceId = c.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim();
  if (!priceId || !c.env.STRIPE_SECRET_KEY?.trim())
    return c.json({ error: 'Premium is temporarily unavailable.' }, 503);
  try {
    return c.json(publicOffer(await createStripe(c.env).prices.retrieve(priceId)));
  } catch {
    return c.json({ error: 'Could not load Premium pricing. Please try again.' }, 503);
  }
});

billing.get('/entitlement', requireDb, requireSession, async (c) => {
  c.header('Cache-Control', 'no-store');
  return c.json(await getEntitlement(c.get('db'), c.get('userId'), c.env));
});

billing.post('/checkout', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env) || !billingEnabled(c.env))
    return c.json({ error: 'Billing unavailable' }, 404);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId))
    return c.json({ error: 'Account pending deletion' }, 403);
  const priceId = c.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim();
  if (!priceId || !c.env.STRIPE_SECRET_KEY?.trim())
    return c.json({ error: 'Billing not configured' }, 503);
  const entitlement = await getEntitlement(c.get('db'), userId, c.env);
  if (
    entitlement.entitled ||
    ['past_due', 'unpaid', 'paused', 'incomplete'].includes(entitlement.status)
  )
    return c.json(
      { error: 'Manage your existing subscription.', code: 'ALREADY_SUBSCRIBED', entitlement },
      409,
    );
  const session = await createAuth(c.env, c.get('db')).api.getSession({
    headers: c.req.raw.headers,
  });
  if (!session?.user?.email || session.user.id !== userId)
    return c.json({ error: 'Sign in required' }, 401);
  try {
    const stripe = createStripe(c.env);
    publicOffer(await stripe.prices.retrieve(priceId));
    // Serialize this account's concurrent checkouts without a new billing table.
    const result = await withAdminDb(c.get('db'), async (q) => {
      await q('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `billing-checkout:${userId}`,
      ]);
      const customerId = await ensureStripeCustomer(c.get('db'), c.env, userId, session.user.email);
      let trialEligible = entitlement.trialEligible !== false;
      for await (const subscription of stripe.subscriptions.list({
        customer: customerId,
        status: 'all',
        limit: 100,
      })) {
        if (!isEncoreSubscription(subscription, priceId)) continue;
        if (blocksNewCheckout(subscription.status)) {
          await refreshStripeSubscription(c.get('db'), userId, subscription.id, () =>
            stripe.subscriptions.retrieve(subscription.id),
          );
          return { existing: true as const };
        }
        // Even a cancelled trial counts as a previously used trial.
        trialEligible = false;
      }
      const open = await stripe.checkout.sessions.list({
        customer: customerId,
        status: 'open',
        limit: 100,
      });
      const reusable = open.data.find(
        (item) =>
          item.mode === 'subscription' &&
          item.metadata?.product === 'encore-premium' &&
          item.metadata.priceId === priceId &&
          item.url,
      );
      if (reusable?.url) return { url: reusable.url };
      const checkout = await stripe.checkout.sessions.create(
        checkoutParams({ customerId, userId, priceId, origin: webOrigin(c.env), trialEligible }),
        {
          idempotencyKey: `encore-checkout-${crypto.randomUUID()}`,
        },
      );
      return { url: checkout.url };
    });
    if ('existing' in result)
      return c.json(
        { error: 'Manage your existing subscription.', code: 'ALREADY_SUBSCRIBED' },
        409,
      );
    if (!result.url) return c.json({ error: 'Could not start checkout' }, 502);
    return c.json({ url: result.url });
  } catch {
    return c.json({ error: 'Could not start checkout. Please try again.' }, 502);
  }
});

billing.post('/checkout/confirm', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env) || !billingEnabled(c.env))
    return c.json({ error: 'Billing unavailable' }, 404);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const identity = await createAuth(c.env, c.get('db')).api.getSession({
    headers: c.req.raw.headers,
  });
  if (identity?.user?.id !== userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId))
    return c.json({ error: 'Account pending deletion' }, 403);
  const parsed = z
    .object({
      sessionId: z
        .string()
        .regex(/^cs_[a-zA-Z0-9_]+$/)
        .max(256),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid checkout session' }, 400);
  try {
    const stripe = createStripe(c.env);
    const checkout = await stripe.checkout.sessions.retrieve(parsed.data.sessionId);
    const customerId = await getStripeCustomerId(c.get('db'), userId);
    const owner = typeof checkout.customer === 'string' ? checkout.customer : checkout.customer?.id;
    if (!customerId || owner !== customerId || checkout.client_reference_id !== userId)
      return c.json({ error: 'Checkout not found' }, 404);
    const subId = subscriptionIdFrom(checkout);
    if (checkout.mode === 'subscription' && checkout.status === 'complete' && subId) {
      const sub = await stripe.subscriptions.retrieve(subId);
      if (!isEncoreSubscription(sub, c.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim()))
        return c.json({ error: 'Checkout not found' }, 404);
      await refreshStripeSubscription(c.get('db'), userId, subId, () =>
        stripe.subscriptions.retrieve(subId),
      );
    }
    return c.json(await getEntitlement(c.get('db'), userId, c.env));
  } catch {
    return c.json({ error: 'Could not confirm your subscription. Please try again.' }, 502);
  }
});

billing.post('/portal', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env) || !billingEnabled(c.env))
    return c.json({ error: 'Billing unavailable' }, 404);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const identity = await createAuth(c.env, c.get('db')).api.getSession({
    headers: c.req.raw.headers,
  });
  if (identity?.user?.id !== userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId))
    return c.json({ error: 'Account pending deletion' }, 403);
  const customerId = await getStripeCustomerId(c.get('db'), userId);
  if (!customerId) return c.json({ error: 'No billing subscription to manage' }, 404);
  try {
    const portal = await createStripe(c.env).billingPortal.sessions.create({
      customer: customerId,
      return_url: `${webOrigin(c.env)}/account`,
    });
    return c.json({ url: portal.url });
  } catch {
    return c.json({ error: 'Could not open subscription management. Please try again.' }, 502);
  }
});

billing.post('/webhook', requireDb, async (c) => {
  if (!billingEnabled(c.env)) return c.json({ error: 'Billing unavailable' }, 404);
  const secret = c.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !c.env.STRIPE_SECRET_KEY?.trim())
    return c.json({ error: 'Billing not configured' }, 503);
  const signature = c.req.header('stripe-signature');
  if (!signature) return c.json({ error: 'Missing signature' }, 400);
  const stripe = createStripe(c.env);
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await c.req.text(), signature, secret);
  } catch {
    return c.json({ error: 'Invalid signature' }, 400);
  }
  try {
    const fresh = await processBillingWebhook(c.get('db'), event.id, event.type, async (q) => {
      let subId: string | null = null;
      switch (event.type) {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded':
          subId = subscriptionIdFrom(event.data.object);
          break;
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
        case 'customer.subscription.paused':
        case 'customer.subscription.resumed':
          subId = event.data.object.id;
          break;
        case 'invoice.paid':
        case 'invoice.payment_failed':
        case 'invoice.payment_action_required':
          subId = subscriptionIdFrom(event.data.object);
          break;
        default:
          return;
      }
      if (!subId) return;
      await q('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `billing-subscription:${subId}`,
      ]);
      // Re-read under the lock; delivery order cannot restore an older status.
      const sub = await stripe.subscriptions.retrieve(subId);
      if (!isEncoreSubscription(sub, c.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim())) {
        const known = await q('SELECT id FROM subscriptions WHERE stripe_subscription_id = $1', [
          sub.id,
        ]);
        if (!known.rows.length) return;
      }
      const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
      const { rows } = await q(
        'SELECT user_id FROM billing_customers WHERE stripe_customer_id = $1',
        [customerId],
      );
      const userId = rows[0]?.user_id;
      if (typeof userId === 'string') await writeStripeSubscription(q, userId, sub);
    });
    return c.json({ received: true, ...(!fresh ? { duplicate: true } : {}) });
  } catch {
    console.error('stripe webhook handler failed', { eventId: event.id, type: event.type });
    return c.json({ error: 'Handler failed' }, 500);
  }
});
export const billingRoutes = billing;
