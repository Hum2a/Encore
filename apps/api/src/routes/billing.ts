import { Hono } from 'hono';
import type { Pool } from '@neondatabase/serverless';
import type Stripe from 'stripe';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled, webOrigin } from '../env.js';
import { requireDb, requireSession } from '../middleware/session.js';
import { rateLimitAuth } from '../middleware/rate-limit.js';
import { createAuth } from '../auth/auth.js';
import { createStripe, subscriptionIdFrom, TRIAL_DAYS } from '../lib/stripe.js';
import {
  billingEnabled,
  ensureStripeCustomer,
  getEntitlement,
  getStripeCustomerId,
  markWebhookProcessed,
  resolveUserIdForCustomer,
  upsertSubscriptionFromStripe,
} from '../services/billing.js';
import { isUserSoftDeleted } from '../services/account.js';

type BillingEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const billing = new Hono<BillingEnv>();

billing.get('/entitlement', requireDb, requireSession, async (c) => {
  const pool = c.get('db');
  const userId = c.get('userId');
  return c.json(await getEntitlement(pool, userId, c.env));
});

billing.post('/checkout', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env) || !billingEnabled(c.env)) {
    return c.json({ error: 'Billing unavailable' }, 404);
  }
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId)) {
    return c.json({ error: 'Account pending deletion' }, 403);
  }

  const priceId = c.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim();
  if (!priceId || !c.env.STRIPE_SECRET_KEY?.trim()) {
    return c.json({ error: 'Billing not configured' }, 503);
  }

  const entitlement = await getEntitlement(c.get('db'), userId, c.env);
  if (entitlement.entitled || entitlement.status === 'past_due') {
    return c.json(
      { error: 'Already subscribed', code: 'ALREADY_SUBSCRIBED', entitlement },
      409,
    );
  }

  const auth = createAuth(c.env, c.get('db'));
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.email) return c.json({ error: 'Sign in required' }, 401);

  const customerId = await ensureStripeCustomer(
    c.get('db'),
    c.env,
    userId,
    session.user.email,
  );
  const origin = webOrigin(c.env);
  const stripe = createStripe(c.env);
  const checkout = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    client_reference_id: userId,
    success_url: `${origin}/premium?checkout=success`,
    cancel_url: `${origin}/premium?checkout=cancel`,
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: {
      trial_period_days: TRIAL_DAYS,
      metadata: { userId },
    },
    metadata: { userId },
  });

  if (!checkout.url) return c.json({ error: 'Could not start checkout' }, 500);
  return c.json({ url: checkout.url });
});

billing.post('/portal', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env) || !billingEnabled(c.env)) {
    return c.json({ error: 'Billing unavailable' }, 404);
  }
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  if (!c.env.STRIPE_SECRET_KEY?.trim()) {
    return c.json({ error: 'Billing not configured' }, 503);
  }

  const customerId = await getStripeCustomerId(c.get('db'), userId);
  if (!customerId) return c.json({ error: 'No billing customer' }, 404);

  const stripe = createStripe(c.env);
  const portal = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${webOrigin(c.env)}/account`,
  });
  return c.json({ url: portal.url });
});

billing.post('/webhook', requireDb, async (c) => {
  if (!billingEnabled(c.env)) return c.json({ error: 'Billing unavailable' }, 404);
  const secret = c.env.STRIPE_WEBHOOK_SECRET?.trim();
  const key = c.env.STRIPE_SECRET_KEY?.trim();
  if (!secret || !key) return c.json({ error: 'Billing not configured' }, 503);

  const stripe = createStripe(c.env);
  const signature = c.req.header('stripe-signature');
  if (!signature) return c.json({ error: 'Missing signature' }, 400);

  const rawBody = await c.req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, secret);
  } catch {
    return c.json({ error: 'Invalid signature' }, 400);
  }

  const fresh = await markWebhookProcessed(c.get('db'), event.id, event.type);
  if (!fresh) return c.json({ received: true, duplicate: true });

  const pool = c.get('db');

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId =
          session.metadata?.userId ||
          session.client_reference_id ||
          (typeof session.customer === 'string'
            ? await resolveUserIdForCustomer(pool, session.customer)
            : null);
        const subId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id;
        if (userId && subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          await upsertSubscriptionFromStripe(pool, userId, sub);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
        const userId =
          sub.metadata?.userId || (await resolveUserIdForCustomer(pool, customerId));
        if (userId) await upsertSubscriptionFromStripe(pool, userId, sub);
        break;
      }
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice & {
          subscription?: string | { id?: string } | null;
        };
        const subId = subscriptionIdFrom(invoice);
        if (!subId) break;
        const sub = await stripe.subscriptions.retrieve(subId);
        const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
        const userId =
          sub.metadata?.userId || (await resolveUserIdForCustomer(pool, customerId));
        if (userId) await upsertSubscriptionFromStripe(pool, userId, sub);
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error('stripe webhook handler failed', event.type, err);
    return c.json({ error: 'Handler failed' }, 500);
  }

  return c.json({ received: true });
});

export const billingRoutes = billing;
