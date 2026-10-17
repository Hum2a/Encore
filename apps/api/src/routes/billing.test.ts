import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Context, Next } from 'hono';
import { billingRoutes } from './billing.js';
const mocks = vi.hoisted(() => ({
  entitlement: vi.fn(),
  customer: vi.fn(),
  save: vi.fn(),
  write: vi.fn(),
  auth: vi.fn(),
  processed: vi.fn(),
  query: vi.fn(),
  prices: { retrieve: vi.fn() },
  subscriptions: { list: vi.fn(), retrieve: vi.fn() },
  checkout: { sessions: { list: vi.fn(), create: vi.fn(), retrieve: vi.fn() } },
  billingPortal: { sessions: { create: vi.fn() } },
  webhooks: { constructEventAsync: vi.fn() },
}));
vi.mock('../lib/stripe.js', async (original) => ({
  ...(await original<typeof import('../lib/stripe.js')>()),
  createStripe: () => mocks,
}));
vi.mock('../db/client.js', () => ({
  withAdminDb: async (_: unknown, fn: (q: typeof mocks.query) => Promise<unknown>) =>
    fn(mocks.query),
}));
vi.mock('../middleware/session.js', () => ({
  requireDb: async (c: Context, next: Next) => {
    c.set('db', {});
    await next();
  },
  requireSession: async (c: Context, next: Next) => {
    c.set('userId', 'user-1');
    await next();
  },
}));
vi.mock('../middleware/rate-limit.js', () => ({
  rateLimitAuth: async (_: Context, next: Next) => next(),
}));
vi.mock('../auth/auth.js', () => ({ createAuth: () => ({ api: { getSession: mocks.auth } }) }));
vi.mock('../services/account.js', () => ({ isUserSoftDeleted: async () => false }));
vi.mock('../services/billing.js', () => ({
  billingEnabled: (env: { ENABLE_BILLING?: string }) => env.ENABLE_BILLING === 'true',
  ensureStripeCustomer: async () => 'cus_1',
  getStripeCustomerId: mocks.customer,
  getEntitlement: mocks.entitlement,
  refreshStripeSubscription: mocks.save,
  writeStripeSubscription: mocks.write,
  processBillingWebhook: mocks.processed,
}));
const env = {
  ENABLE_ACCOUNTS: 'true',
  ENABLE_BILLING: 'true',
  WEB_ORIGIN: 'https://encore.casa',
  STRIPE_SECRET_KEY: 'sk_test_fixture',
  STRIPE_PRICE_PREMIUM_MONTHLY: 'price_1',
  STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
};
const free = { billingEnabled: true, entitled: false, status: 'none', trialEligible: true };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.entitlement.mockResolvedValue(free);
  mocks.customer.mockResolvedValue('cus_1');
  mocks.auth.mockResolvedValue({ user: { id: 'user-1', email: 'test@example.com' } });
  mocks.prices.retrieve.mockResolvedValue({
    active: true,
    type: 'recurring',
    unit_amount: 199,
    currency: 'gbp',
    recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
  });
  mocks.subscriptions.list.mockReturnValue((async function* () {})());
  mocks.checkout.sessions.list.mockResolvedValue({ data: [] });
  mocks.checkout.sessions.create.mockResolvedValue({ url: 'https://checkout.stripe.com/test' });
  mocks.query.mockResolvedValue({ rows: [{ user_id: 'user-1' }] });
  mocks.processed.mockImplementation(
    async (
      _: unknown,
      _id: string,
      _type: string,
      handle: (q: typeof mocks.query) => Promise<void>,
    ) => {
      await handle(mocks.query);
      return true;
    },
  );
});
const request = (path: string, body?: object) =>
  billingRoutes.request(
    path,
    {
      method: 'POST',
      headers: { origin: env.WEB_ORIGIN, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    env,
  );
describe('billing routes', () => {
  it('returns a public offer from Stripe and disables it with billing off', async () => {
    expect(await (await billingRoutes.request('/offer', {}, env)).json()).toMatchObject({
      monthly: { amount: 199, currency: 'gbp' },
    });
    expect(
      await (await billingRoutes.request('/offer', {}, { ...env, ENABLE_BILLING: 'false' })).json(),
    ).toMatchObject({ billingEnabled: false, monthly: null });
  });
  it('blocks a cross-site checkout before contacting Stripe', async () => {
    const result = await billingRoutes.request(
      '/checkout',
      { method: 'POST', headers: { origin: 'https://untrusted.example' } },
      env,
    );
    expect(result.status).toBe(403);
    expect(mocks.checkout.sessions.create).not.toHaveBeenCalled();
  });
  it('requires the current Better Auth identity for billing mutations', async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await request('/checkout')).status).toBe(401);
    expect((await request('/checkout/confirm', { sessionId: 'cs_test_own' })).status).toBe(401);
    expect((await request('/portal')).status).toBe(401);
    expect(mocks.checkout.sessions.create).not.toHaveBeenCalled();
  });
  it('starts an eligible trial but omits a repeat trial after prior subscription history', async () => {
    expect((await request('/checkout')).status).toBe(200);
    expect(
      mocks.checkout.sessions.create.mock.calls[0]![0].subscription_data.trial_period_days,
    ).toBe(7);
    mocks.subscriptions.list.mockReturnValue(
      (async function* () {
        yield { status: 'canceled', metadata: { product: 'encore-premium' } };
      })(),
    );
    expect((await request('/checkout')).status).toBe(200);
    expect(mocks.checkout.sessions.create.mock.calls[1]![0].subscription_data).not.toHaveProperty(
      'trial_period_days',
    );
  });
  it('reuses an existing checkout instead of creating another', async () => {
    mocks.checkout.sessions.list.mockResolvedValue({
      data: [
        {
          mode: 'subscription',
          metadata: { product: 'encore-premium', priceId: 'price_1' },
          url: 'https://checkout.stripe.com/existing',
        },
      ],
    });
    expect(await (await request('/checkout')).json()).toEqual({
      url: 'https://checkout.stripe.com/existing',
    });
    expect(mocks.checkout.sessions.create).not.toHaveBeenCalled();
  });
  it('checks live subscriptions when the local webhook has not arrived', async () => {
    mocks.subscriptions.list.mockReturnValue(
      (async function* () {
        yield { status: 'active', id: 'sub_existing', metadata: { product: 'encore-premium' } };
      })(),
    );
    expect((await request('/checkout')).status).toBe(409);
    expect(mocks.save).toHaveBeenCalled();
    expect(mocks.checkout.sessions.create).not.toHaveBeenCalled();
  });
  it('rejects a checkout belonging to another account', async () => {
    mocks.checkout.sessions.retrieve.mockResolvedValue({
      customer: 'cus_other',
      client_reference_id: 'other',
      status: 'complete',
      mode: 'subscription',
      subscription: 'sub_other',
    });
    expect((await request('/checkout/confirm', { sessionId: 'cs_test_other' })).status).toBe(404);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it('only synchronizes a completed owned checkout using Stripe subscription state', async () => {
    mocks.checkout.sessions.retrieve.mockResolvedValue({
      customer: 'cus_1',
      client_reference_id: 'user-1',
      status: 'open',
      mode: 'subscription',
      subscription: 'sub_1',
    });
    await request('/checkout/confirm', { sessionId: 'cs_test_own' });
    expect(mocks.save).not.toHaveBeenCalled();
    mocks.checkout.sessions.retrieve.mockResolvedValue({
      customer: 'cus_1',
      client_reference_id: 'user-1',
      status: 'complete',
      mode: 'subscription',
      subscription: 'sub_1',
    });
    mocks.subscriptions.retrieve.mockResolvedValue({
      id: 'sub_1',
      status: 'trialing',
      metadata: { product: 'encore-premium' },
    });
    await request('/checkout/confirm', { sessionId: 'cs_test_own' });
    expect(mocks.save).toHaveBeenCalledWith(
      expect.anything(),
      'user-1',
      'sub_1',
      expect.any(Function),
    );
  });
  it('uses current subscription state for a delayed invoice event', async () => {
    mocks.webhooks.constructEventAsync.mockResolvedValue({
      id: 'evt_invoice',
      type: 'invoice.paid',
      data: { object: { parent: { subscription_details: { subscription: 'sub_1' } } } },
    });
    mocks.subscriptions.retrieve.mockResolvedValue({
      id: 'sub_1',
      status: 'canceled',
      customer: 'cus_1',
    });
    const result = await billingRoutes.request(
      '/webhook',
      { method: 'POST', headers: { 'stripe-signature': 'fixture' }, body: 'fixture' },
      env,
    );
    expect(result.status).toBe(200);
    expect(mocks.write).toHaveBeenCalledWith(
      mocks.query,
      'user-1',
      expect.objectContaining({ status: 'canceled' }),
    );
  });
  it('keeps failed webhook processing retryable and rejects invalid signatures', async () => {
    mocks.webhooks.constructEventAsync.mockRejectedValueOnce(new Error('invalid signature'));
    expect(
      (
        await billingRoutes.request(
          '/webhook',
          { method: 'POST', headers: { 'stripe-signature': 'fixture' }, body: 'fixture' },
          env,
        )
      ).status,
    ).toBe(400);
    expect(mocks.processed).not.toHaveBeenCalled();
    mocks.webhooks.constructEventAsync.mockResolvedValue({
      id: 'evt_fail',
      type: 'invoice.paid',
      data: { object: {} },
    });
    mocks.processed.mockRejectedValueOnce(new Error('temporary failure'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      (
        await billingRoutes.request(
          '/webhook',
          { method: 'POST', headers: { 'stripe-signature': 'fixture' }, body: 'fixture' },
          env,
        )
      ).status,
    ).toBe(500);
    vi.restoreAllMocks();
  });
});
