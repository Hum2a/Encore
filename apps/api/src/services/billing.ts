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
import { withAdminDb } from '../db/client.js';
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
       LIMIT 1`,
      [userId],
    );
    return rows[0] as
      | {
          status: string;
          current_period_end: string | null;
          trial_end: string | null;
          cancel_at_period_end: boolean;
          stripe_subscription_id: string;
          stripe_price_id: string;
        }
      | undefined;
  });

  if (!row) return emptyEntitlement(billingOn);

  const status = asStatus(row.status);
  const comp = isCompSubscription(row.stripe_subscription_id, row.stripe_price_id);
  const entitled = isPremiumEntitled(status, row.current_period_end, Date.now(), { comp });
  const plan: BillingPlan = entitled ? 'premium' : 'free';
  return {
    billingEnabled: billingOn,
    plan,
    status,
    entitled,
    trialEndsAt: row.trial_end,
    renewsAt: row.current_period_end,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    source: entitled ? (comp ? 'comp' : 'stripe') : 'none',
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
  const customer = await stripe.customers.create({
    email,
    metadata: { userId },
  });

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

type LooseSubscription = {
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
};

function periodEndUnix(sub: LooseSubscription): number | null {
  if (typeof sub.current_period_end === 'number') return sub.current_period_end;
  const itemEnd = sub.items?.data?.[0]?.current_period_end;
  return typeof itemEnd === 'number' ? itemEnd : null;
}

export async function upsertSubscriptionFromStripe(
  pool: Pool,
  userId: string,
  sub: LooseSubscription,
): Promise<void> {
  const priceId = sub.items?.data?.[0]?.price?.id ?? '';
  await withAdminDb(pool, async (q) => {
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
        unixToIso(periodEndUnix(sub)),
        unixToIso(sub.trial_end ?? null),
        Boolean(sub.cancel_at_period_end),
      ],
    );
  });
}

export async function markWebhookProcessed(
  pool: Pool,
  eventId: string,
  type: string,
): Promise<boolean> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `INSERT INTO stripe_webhook_events (id, type, processed_at)
       VALUES ($1, $2, now())
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [eventId, type],
    );
    return rows.length > 0;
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
