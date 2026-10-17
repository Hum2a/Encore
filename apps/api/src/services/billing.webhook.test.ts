import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pool } from '@neondatabase/serverless';
import { getEntitlement, processBillingWebhook, writeStripeSubscription } from './billing.js';
vi.mock('./admin.js', () => ({ writeAudit: vi.fn() }));
let committed: Set<string>;
let pending: Set<string>;
const client = {
  query: vi.fn(async (sql: string, args?: unknown[]) => {
    if (sql === 'BEGIN') pending = new Set(committed);
    if (sql === 'COMMIT') committed = new Set(pending);
    if (sql === 'ROLLBACK') pending = new Set(committed);
    if (sql.includes('INSERT INTO stripe_webhook_events')) {
      const id = String(args![0]);
      if (pending.has(id)) return { rows: [] };
      pending.add(id);
      return { rows: [{ id }] };
    }
    return { rows: [] };
  }),
  release: vi.fn(),
};
const pool = { connect: async () => client } as unknown as Pool;
beforeEach(() => {
  committed = new Set();
  pending = new Set();
  vi.clearAllMocks();
});
describe('billing webhook transactions', () => {
  it('does not confuse a future cancellation with the next renewal', async () => {
    const q = vi.fn(async () => ({ rows: [] }));
    await writeStripeSubscription(q, 'user', {
      id: 'sub_1',
      status: 'active',
      current_period_end: 200,
      cancel_at: 400,
    });
    const next = q.mock.calls[0] as unknown as [string, unknown[]];
    expect(next[1][4]).toBe(new Date(200_000).toISOString());
    expect(next[1][6]).toBe(false);
    q.mockClear();
    await writeStripeSubscription(q, 'user', {
      id: 'sub_1',
      status: 'active',
      current_period_end: 200,
      cancel_at: 150,
    });
    const cancelled = q.mock.calls[0] as unknown as [string, unknown[]];
    expect(cancelled[1][4]).toBe(new Date(150_000).toISOString());
    expect(cancelled[1][6]).toBe(true);
  });
  it('rolls back failed delivery receipts so a retry can apply the subscription', async () => {
    await expect(
      processBillingWebhook(pool, 'evt_1', 'customer.subscription.updated', async () => {
        throw new Error('temporary failure');
      }),
    ).rejects.toThrow('temporary failure');
    expect(committed.has('evt_1')).toBe(false);
    const apply = vi.fn(async () => {});
    expect(await processBillingWebhook(pool, 'evt_1', 'customer.subscription.updated', apply)).toBe(
      true,
    );
    expect(committed.has('evt_1')).toBe(true);
    expect(await processBillingWebhook(pool, 'evt_1', 'customer.subscription.updated', apply)).toBe(
      false,
    );
    expect(apply).toHaveBeenCalledTimes(1);
  });
  it('does not let an expired complimentary grant shadow a valid trial', async () => {
    const query = vi.fn(async (sql: string) => ({
      rows: sql.includes('FROM subscriptions')
        ? [
            {
              status: 'active',
              stripe_subscription_id: 'comp_user',
              stripe_price_id: 'comp',
              current_period_end: '2000-01-01T00:00:00Z',
              trial_end: null,
              cancel_at_period_end: false,
            },
            {
              status: 'trialing',
              stripe_subscription_id: 'sub_user',
              stripe_price_id: 'price_test',
              current_period_end: '2099-01-01T00:00:00Z',
              trial_end: '2099-01-01T00:00:00Z',
              cancel_at_period_end: false,
            },
          ]
        : sql.includes('FROM billing_customers')
          ? [{ stripe_customer_id: 'cus_user' }]
          : [],
    }));
    const db = { connect: async () => ({ query, release: vi.fn() }) } as unknown as Pool;
    expect(await getEntitlement(db, 'user', { ENABLE_BILLING: 'true' })).toMatchObject({
      entitled: true,
      status: 'trialing',
      source: 'stripe',
      trialEligible: false,
      canManageBilling: true,
    });
  });
});
