import { describe, expect, it, vi, afterEach } from 'vitest';
import { runHealthChecks } from './devtools-health.js';
import type { ApiEnv } from '../env.js';
const price = vi.hoisted(() => vi.fn());
vi.mock('../lib/stripe.js', async (original) => ({
  ...(await original<typeof import('../lib/stripe.js')>()),
  createStripe: () => ({ prices: { retrieve: price } }),
}));

vi.mock('../db/client.js', () => ({
  withAdminDb: async (_pool: unknown, fn: (q: unknown) => Promise<unknown>) => {
    const q = async (sql: string) => {
      if (sql.includes('pg_class')) {
        return {
          rows: Array.from({ length: 20 }, (_, i) => ({
            name: `t${i}`,
            rls: true,
            force: true,
          })),
        };
      }
      if (sql.includes('auth_account')) {
        throw new Error('permission denied');
      }
      return { rows: [{ '?column?': 1 }] };
    };
    return fn(q);
  },
}));

vi.mock('./admin.js', async () => {
  const actual = await vi.importActual<typeof import('./admin.js')>('./admin.js');
  return {
    ...actual,
    getDiagnostics: async () => ({
      environment: 'test',
      version: '0.0.0',
      accountsEnabled: true,
      resendConfigured: false,
      forceRlsTables: 20,
      tableCount: 20,
      encoreAppAuthDenied: true,
      poolOk: true,
    }),
  };
});

describe('runHealthChecks', () => {
  it('rejects inactive and non-monthly Stripe prices before activation', async () => {
    const env: ApiEnv = {
      ENABLE_BILLING: 'true',
      STRIPE_SECRET_KEY: 'sk_test_fixture',
      STRIPE_PRICE_PREMIUM_MONTHLY: 'price_fixture',
      STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
    };
    const valid = {
      id: 'price_fixture',
      active: true,
      type: 'recurring',
      unit_amount: 199,
      currency: 'gbp',
      recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
    };
    price.mockResolvedValue({ ...valid, active: false });
    expect((await runHealthChecks({} as never, env, ['stripe.price'])).results[0]?.status).toBe(
      'fail',
    );
    price.mockResolvedValue({ ...valid, recurring: { ...valid.recurring, interval: 'year' } });
    expect((await runHealthChecks({} as never, env, ['stripe.price'])).results[0]?.status).toBe(
      'fail',
    );
    price.mockResolvedValue(valid);
    expect((await runHealthChecks({} as never, env, ['stripe.price'])).results[0]?.status).toBe(
      'pass',
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('filters to requested ids and skips billing when off', async () => {
    const env: ApiEnv = {
      ENVIRONMENT: 'development',
      VERSION: '1.2.3',
      WEB_ORIGIN: 'http://localhost:5173',
      ENABLE_ACCOUNTS: 'false',
      ENABLE_BILLING: 'false',
      SESSION_SECRET: 'x'.repeat(32),
      BETTER_AUTH_SECRET: 'y'.repeat(32),
    };
    const report = await runHealthChecks({} as never, env, [
      'env.identity',
      'worker.healthz',
      'stripe.price',
      'google.oauth',
    ]);
    expect(report.ok).toBe(true);
    expect(report.results.map((r) => r.id)).toEqual([
      'env.identity',
      'worker.healthz',
      'stripe.price',
      'google.oauth',
    ]);
    expect(report.results.find((r) => r.id === 'env.identity')?.status).toBe('pass');
    expect(report.results.find((r) => r.id === 'stripe.price')?.status).toBe('skip');
    expect(report.results.find((r) => r.id === 'google.oauth')?.status).toBe('skip');
    expect(report.summary.fail).toBe(0);
  });

  it('fails half-configured google oauth', async () => {
    const env: ApiEnv = {
      ENVIRONMENT: 'development',
      VERSION: '1.0.0',
      GOOGLE_CLIENT_ID: 'only-id',
    };
    const report = await runHealthChecks({} as never, env, ['google.oauth']);
    expect(report.results[0]?.status).toBe('fail');
  });

  it('maps turnstile dummy probe via fetch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ success: false, 'error-codes': ['invalid-input-response'] }),
      ),
    );
    const env: ApiEnv = {
      ENVIRONMENT: 'development',
      VERSION: '1.0.0',
      TURNSTILE_SECRET_KEY: 'test-secret',
    };
    const report = await runHealthChecks({} as never, env, ['turnstile.verify']);
    expect(report.results[0]?.status).toBe('pass');
  });
});
