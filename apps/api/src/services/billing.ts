import type { Pool } from '@neondatabase/serverless';
import {
  COMP_PRICE_ID,
  isCompSubscription,
  isPremiumEntitled,
  type BillingEntitlement,
  type BillingPlan,
  type BillingSubscriptionStatus,
} from '@encore/shared';
import type { ApiEnv } from '../env.js';
import { withAdminDb, type QueryFn } from '../db/client.js';
import { createStripe, TRIAL_DAYS } from '../lib/stripe.js';
import { writeAudit } from './admin.js';

export { TRIAL_DAYS };

export function billingEnabled(env: ApiEnv): boolean {
  return env.ENABLE_BILLING === 'true' || env.ENABLE_BILLING === '1';
}

function asStatus(raw: string | null | undefined): BillingSubscriptionStatus {
  const s = raw ?? 'none';
  const allowed: BillingSubscriptionStatus[] = [
    'active',
    'trialing',
    'past_due',
    'canceled',
    'unpaid',
    'incomplete',
    'incomplete_expired',
    'paused',
    'none',
  ];
  return (
    allowed.includes(s as BillingSubscriptionStatus) ? s : 'none'
  ) as BillingSubscriptionStatus;
}

function emptyEntitlement(billingOn: boolean): BillingEntitlement {
  return {
    billingEnabled: billingOn,
    plan: 'free',
    status: 'none',
    entitled: false,
    trialEndsAt: null,
    renewsAt: null,
    cancelAtPeriodEnd: false,
    source: 'none',
  };
}

export async function getEntitlement(
  pool: Pool,
  userId: string | null,
  env: ApiEnv,
): Promise<BillingEntitlement> {
  const billingOn = billingEnabled(env);
  if (!userId) return emptyEntitlement(billingOn);

  const row = await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT status, current_period_end, trial_end, cancel_at_period_end,
              stripe_subscription_id, stripe_price_id
       FROM subscriptions
       WHERE user_id = $1
       ORDER BY
         CASE status
           WHEN 'active' THEN 0
           WHEN 'trialing' THEN 1
           WHEN 'past_due' THEN 2
           ELSE 3
         END,
         updated_at DESC
       `,
      [userId],
    );
    return rows as {
      status: string;
      current_period_end: string | null;
      trial_end: string | null;
      cancel_at_period_end: boolean;
      stripe_subscription_id: string;
      stripe_price_id: string;
    }[];
  });

  const customerId = await getStripeCustomerId(pool, userId);
  const trialEligible = !row.some(
    (item) =>
      !isCompSubscription(item.stripe_subscription_id, item.stripe_price_id) &&
      !['incomplete', 'incomplete_expired'].includes(item.status),
  );
  const selected =
    row.find((item) =>
      isPremiumEntitled(item.status, item.current_period_end, Date.now(), {
        comp: isCompSubscription(item.stripe_subscription_id, item.stripe_price_id),
      }),
    ) ?? row[0];
  if (!selected)
    return { ...emptyEntitlement(billingOn), trialEligible, canManageBilling: Boolean(customerId) };

  const status = asStatus(selected.status);
  const comp = isCompSubscription(selected.stripe_subscription_id, selected.stripe_price_id);
  const entitled = isPremiumEntitled(status, selected.current_period_end, Date.now(), { comp });
  const plan: BillingPlan = entitled ? 'premium' : 'free';
  return {
    billingEnabled: billingOn,
    plan,
    status,
    entitled,
    trialEndsAt: selected.trial_end,
    renewsAt: selected.current_period_end,
    cancelAtPeriodEnd: Boolean(selected.cancel_at_period_end),
    source: entitled ? (comp ? 'comp' : 'stripe') : 'none',
    trialEligible,
    canManageBilling: Boolean(customerId),
  };
}

/** Admin complimentary Premium. `days` null/undefined = until revoked. */
export async function giftCompPremium(
  pool: Pool,
  actorUserId: string,
  targetUserId: string,
  days: number | null | undefined,
  env: ApiEnv,
): Promise<BillingEntitlement> {
  const exists = await withAdminDb(pool, async (q) => {
    const { rows } = await q(`SELECT id FROM users WHERE id = $1`, [targetUserId]);
    return rows.length > 0;
  });
  if (!exists) throw new Error('User not found');

  const periodEnd =
    days != null && days > 0
      ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
      : null;
  const subId = `comp_${targetUserId}`;

  await withAdminDb(pool, async (q) => {
    await q(
      `INSERT INTO subscriptions (
         user_id, stripe_subscription_id, stripe_price_id, status,
         current_period_end, trial_end, cancel_at_period_end, created_at, updated_at
       ) VALUES ($1, $2, $3, 'active', $4, NULL, false, now(), now())
       ON CONFLICT (stripe_subscription_id) DO UPDATE SET
         status = 'active',
         stripe_price_id = EXCLUDED.stripe_price_id,
         current_period_end = EXCLUDED.current_period_end,
         cancel_at_period_end = false,
         updated_at = now()`,
      [targetUserId, subId, COMP_PRICE_ID, periodEnd],
    );
    await writeAudit(q, actorUserId, 'billing.premium.gift', 'user', targetUserId, {
      days: days ?? null,
      periodEnd,
      source: 'comp',
    });
  });

  return getEntitlement(pool, targetUserId, env);
}

export async function revokeCompPremium(
  pool: Pool,
  actorUserId: string,
  targetUserId: string,
  env: ApiEnv,
): Promise<BillingEntitlement> {
  await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `UPDATE subscriptions
       SET status = 'canceled', cancel_at_period_end = true, updated_at = now()
       WHERE user_id = $1
         AND (stripe_subscription_id LIKE 'comp_%' OR stripe_price_id = $2)
       RETURNING id`,
      [targetUserId, COMP_PRICE_ID],
    );
    await writeAudit(q, actorUserId, 'billing.premium.revoke', 'user', targetUserId, {
      revoked: rows.length,
      source: 'comp',
    });
  });
  return getEntitlement(pool, targetUserId, env);
}

export async function getStripeCustomerId(pool: Pool, userId: string): Promise<string | null> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT stripe_customer_id FROM billing_customers WHERE user_id = $1`,
      [userId],
    );
    return rows[0]?.stripe_customer_id ? String(rows[0].stripe_customer_id) : null;
  });
}

export async function ensureStripeCustomer(
  pool: Pool,
  env: ApiEnv,
  userId: string,
  email: string,
): Promise<string> {
  const existing = await getStripeCustomerId(pool, userId);
  if (existing) return existing;

  const stripe = createStripe(env);
  const customer = await stripe.customers.create(
    {
      email,
      metadata: { userId },
    },
    { idempotencyKey: `encore-customer-${userId}` },
  );

  await withAdminDb(pool, async (q) => {
    await q(
      `INSERT INTO billing_customers (user_id, stripe_customer_id, created_at, updated_at)
       VALUES ($1, $2, now(), now())
       ON CONFLICT (user_id) DO UPDATE SET
         stripe_customer_id = EXCLUDED.stripe_customer_id,
         updated_at = now()`,
      [userId, customer.id],
    );
  });
  return customer.id;
}

function unixToIso(sec: number | null | undefined): string | null {
  if (sec == null) return null;
  return new Date(sec * 1000).toISOString();
}

export type LooseSubscription = {
  id: string;
  status: string;
  items?: {
    data?: Array<{
      price?: { id?: string | null } | null;
      current_period_end?: number | null;
    }>;
  };
  current_period_end?: number | null;
  trial_end?: number | null;
  cancel_at_period_end?: boolean | null;
  cancel_at?: number | null;
};

function periodEndUnix(sub: LooseSubscription): number | null {
  if (typeof sub.current_period_end === 'number') return sub.current_period_end;
  const itemEnd = sub.items?.data?.[0]?.current_period_end;
  return typeof itemEnd === 'number' ? itemEnd : null;
}

export async function refreshStripeSubscription(
  pool: Pool,
  userId: string,
  subscriptionId: string,
  load: () => Promise<LooseSubscription>,
): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await q('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `billing-subscription:${subscriptionId}`,
    ]);
    const sub = await load();
    if (sub.id !== subscriptionId) throw new Error('Subscription mismatch');
    await writeStripeSubscription(q, userId, sub);
  });
}

export async function writeStripeSubscription(
  q: QueryFn,
  userId: string,
  sub: LooseSubscription,
): Promise<void> {
  const priceId = sub.items?.data?.[0]?.price?.id ?? '';
  const periodEnd = periodEndUnix(sub);
  const cancelling = Boolean(
    sub.cancel_at_period_end ||
    (sub.cancel_at != null && (periodEnd == null || sub.cancel_at <= periodEnd)),
  );
  const end =
    cancelling && sub.cancel_at != null
      ? Math.min(sub.cancel_at, periodEnd ?? sub.cancel_at)
      : periodEnd;
  await q(
    `INSERT INTO subscriptions (
         user_id, stripe_subscription_id, stripe_price_id, status,
         current_period_end, trial_end, cancel_at_period_end, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
       ON CONFLICT (stripe_subscription_id) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         stripe_price_id = EXCLUDED.stripe_price_id,
         status = EXCLUDED.status,
         current_period_end = EXCLUDED.current_period_end,
         trial_end = EXCLUDED.trial_end,
         cancel_at_period_end = EXCLUDED.cancel_at_period_end,
         updated_at = now()`,
    [
      userId,
      sub.id,
      priceId,
      sub.status,
      unixToIso(end),
      unixToIso(sub.trial_end ?? null),
      cancelling,
    ],
  );
}

/** The receipt and subscription write commit together; failures remain retryable. */
export async function processBillingWebhook(
  pool: Pool,
  eventId: string,
  type: string,
  handle: (query: QueryFn) => Promise<void>,
): Promise<boolean> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `INSERT INTO stripe_webhook_events (id, type, processed_at)
       VALUES ($1, $2, now())
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [eventId, type],
    );
    if (!rows.length) return false;
    await handle(q);
    return true;
  });
}

export async function resolveUserIdForCustomer(
  pool: Pool,
  stripeCustomerId: string,
): Promise<string | null> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT user_id FROM billing_customers WHERE stripe_customer_id = $1`,
      [stripeCustomerId],
    );
    return rows[0]?.user_id ? String(rows[0].user_id) : null;
  });
}

/** Best-effort cancel + delete local billing rows before user hard purge. */
export async function purgeBillingForUser(pool: Pool, env: ApiEnv, userId: string): Promise<void> {
  const customerId = await getStripeCustomerId(pool, userId);
  if (customerId && env.STRIPE_SECRET_KEY?.trim()) {
    try {
      const stripe = createStripe(env);
      const subs = await stripe.subscriptions.list({
        customer: customerId,
        status: 'all',
        limit: 20,
      });
      for (const sub of subs.data) {
        if (sub.status !== 'canceled') {
          await stripe.subscriptions.cancel(sub.id).catch(() => undefined);
        }
      }
    } catch {
      /* continue local delete */
    }
  }
  await withAdminDb(pool, async (q) => {
    await q(`DELETE FROM subscriptions WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM billing_customers WHERE user_id = $1`, [userId]);
  });
}
