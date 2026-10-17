import type { Pool } from '@neondatabase/serverless';
import {
  DEVTOOLS_HEALTH_CATALOG,
  DEVTOOLS_HEALTH_CHECK_IDS,
  googleOauthConfigStatus,
  secretLengthBand,
  summarizeHealthResults,
  turnstileDummyProbeStatus,
  type HealthCheckCatalogEntry,
  type HealthCheckResult,
  type HealthRunResponse,
  type HealthStatus,
} from '@encore/shared';
import type { ApiEnv } from '../env.js';
import { accountsEnabled, billingEnabled, webOrigin } from '../env.js';
import { withAdminDb } from '../db/client.js';
import { createStripe } from '../lib/stripe.js';
import { publicOffer } from './billing-checkout.js';
import { getDiagnostics } from './admin.js';

const CHECK_TIMEOUT_MS = 5000;
/** Align with historical RLS probe threshold in admin routes. */
const MIN_FORCE_RLS_TABLES = 18;

export function listHealthCatalog(): readonly HealthCheckCatalogEntry[] {
  return DEVTOOLS_HEALTH_CATALOG;
}

function databaseHostname(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const u = new URL(url.trim().replace(/^postgres(ql)?:\/\//, 'https://'));
    return u.hostname || null;
  } catch {
    return null;
  }
}

async function timed<T>(
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<{ value: T; ms: number }> {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CHECK_TIMEOUT_MS);
  try {
    const value = await fn(ctrl.signal);
    return { value, ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

function result(
  id: string,
  label: string,
  status: HealthStatus,
  ms: number,
  detail?: string,
  meta?: Record<string, unknown>,
): HealthCheckResult {
  const out: HealthCheckResult = { id, label, status, ms };
  if (detail !== undefined) out.detail = detail;
  if (meta !== undefined) out.meta = meta;
  return out;
}

function catalogLabel(id: string): string {
  return DEVTOOLS_HEALTH_CATALOG.find((c) => c.id === id)?.label ?? id;
}

async function checkEnvIdentity(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'env.identity';
  const environment = env.ENVIRONMENT?.trim() ?? '';
  const version = env.VERSION?.trim() ?? '';
  const origin = webOrigin(env);
  if (!environment || !version) {
    return result(id, catalogLabel(id), 'fail', 0, 'ENVIRONMENT or VERSION missing', {
      environment: environment || null,
      version: version || null,
      webOrigin: origin,
    });
  }
  return result(id, catalogLabel(id), 'pass', 0, `${environment} · v${version}`, {
    environment,
    version,
    webOrigin: origin,
  });
}

async function checkWorkerHealthz(): Promise<HealthCheckResult> {
  const id = 'worker.healthz';
  return result(id, catalogLabel(id), 'pass', 0, 'ok');
}

async function checkNeonConnect(pool: Pool, env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'neon.connect';
  const host = databaseHostname(env.DATABASE_URL);
  try {
    const { ms } = await timed(async () => {
      await withAdminDb(pool, async (q) => {
        await q(`SELECT 1`);
      });
    });
    return result(id, catalogLabel(id), 'pass', ms, host ? `Connected (${host})` : 'Connected', {
      host,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'query failed';
    return result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200), { host });
  }
}

async function checkNeonRls(pool: Pool, env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'neon.rls';
  try {
    const { value: diag, ms } = await timed(async () => getDiagnostics(pool, env));
    const passed =
      diag.poolOk && diag.forceRlsTables >= MIN_FORCE_RLS_TABLES && diag.encoreAppAuthDenied;
    return result(
      id,
      catalogLabel(id),
      passed ? 'pass' : 'fail',
      ms,
      passed
        ? `FORCE RLS on ${diag.forceRlsTables}/${diag.tableCount}; auth deny ok`
        : `FORCE RLS ${diag.forceRlsTables} (need >=${MIN_FORCE_RLS_TABLES}), authDenied=${diag.encoreAppAuthDenied}`,
      {
        forceRlsTables: diag.forceRlsTables,
        tableCount: diag.tableCount,
        encoreAppAuthDenied: diag.encoreAppAuthDenied,
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'diagnostics failed';
    return result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200));
  }
}

async function checkAccountsConfig(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'accounts.config';
  const enabled = accountsEnabled(env);
  const session = secretLengthBand(env.SESSION_SECRET);
  const ba = secretLengthBand(env.BETTER_AUTH_SECRET);
  if (!enabled) {
    return result(id, catalogLabel(id), 'pass', 0, 'Accounts disabled', {
      accountsEnabled: false,
      sessionSecret: session,
      betterAuthSecret: ba,
    });
  }
  if (session === 'missing' || ba === 'missing') {
    return result(id, catalogLabel(id), 'fail', 0, 'Accounts on but session/BA secret missing', {
      accountsEnabled: true,
      sessionSecret: session,
      betterAuthSecret: ba,
    });
  }
  if (session === 'short' || ba === 'short') {
    return result(id, catalogLabel(id), 'warn', 0, 'Secret shorter than 16 chars', {
      accountsEnabled: true,
      sessionSecret: session,
      betterAuthSecret: ba,
    });
  }
  return result(id, catalogLabel(id), 'pass', 0, 'Accounts on; secrets present', {
    accountsEnabled: true,
    sessionSecret: session,
    betterAuthSecret: ba,
  });
}

async function checkResendDomains(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'resend.domains';
  const key = env.RESEND_API_KEY?.trim();
  if (!key) {
    return result(id, catalogLabel(id), 'skip', 0, 'RESEND_API_KEY not set');
  }
  try {
    const { value, ms } = await timed(async (signal) => {
      const res = await fetch('https://api.resend.com/domains', {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
        signal,
      });
      const body = (await res.json().catch(() => ({}))) as {
        data?: Array<{ name?: string; status?: string }>;
        message?: string;
      };
      return { res, body };
    });
    if (value.res.status === 401 || value.res.status === 403) {
      return result(id, catalogLabel(id), 'fail', ms, `Resend auth failed (${value.res.status})`);
    }
    if (!value.res.ok) {
      return result(id, catalogLabel(id), 'fail', ms, `Resend domains HTTP ${value.res.status}`);
    }
    const domains = value.body.data ?? [];
    const names = domains.map((d) => d.name).filter(Boolean) as string[];
    const verifiedEncore = domains.some(
      (d) =>
        (d.name === 'encore.casa' || d.name?.endsWith('.encore.casa')) &&
        (d.status === 'verified' || d.status === 'active'),
    );
    const accountsOn = accountsEnabled(env);
    const envName = (env.ENVIRONMENT ?? '').toLowerCase();
    const outsideDev = envName !== 'development' && envName !== 'dev' && envName !== '';
    if (accountsOn && outsideDev && !verifiedEncore) {
      return result(
        id,
        catalogLabel(id),
        'warn',
        ms,
        `Key ok; no verified encore.casa domain (${names.join(', ') || 'none'})`,
        { domainCount: domains.length },
      );
    }
    return result(
      id,
      catalogLabel(id),
      'pass',
      ms,
      verifiedEncore
        ? 'Key ok; encore.casa verified'
        : `Key ok (${domains.length} domain${domains.length === 1 ? '' : 's'})`,
      { domainCount: domains.length, verifiedEncore },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'fetch failed';
    return result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200));
  }
}

async function checkTurnstile(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'turnstile.verify';
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  const site = env.TURNSTILE_SITE_KEY?.trim();
  if (!secret) {
    const accountsOn = accountsEnabled(env);
    const envName = (env.ENVIRONMENT ?? '').toLowerCase();
    const outsideDev = envName === 'production' || envName === 'staging';
    if (accountsOn && outsideDev) {
      return result(id, catalogLabel(id), 'warn', 0, 'TURNSTILE_SECRET_KEY missing');
    }
    return result(id, catalogLabel(id), 'skip', 0, 'TURNSTILE_SECRET_KEY not set');
  }
  try {
    const { value, ms } = await timed(async (signal) => {
      const body = new URLSearchParams({
        secret,
        response: 'xxxx',
      });
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal,
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        'error-codes'?: string[];
      };
      return { res, json };
    });
    const mapped = turnstileDummyProbeStatus(value.res.ok, value.json['error-codes'] ?? []);
    return result(id, catalogLabel(id), mapped.status, ms, mapped.detail, {
      siteKeyConfigured: Boolean(site),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'fetch failed';
    return result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200));
  }
}

async function checkGoogleOauth(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'google.oauth';
  const mapped = googleOauthConfigStatus(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
  return result(id, catalogLabel(id), mapped.status, 0, mapped.detail);
}

async function checkStripePrice(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'stripe.price';
  if (!billingEnabled(env)) {
    return result(id, catalogLabel(id), 'skip', 0, 'Billing disabled');
  }
  const key = env.STRIPE_SECRET_KEY?.trim();
  const priceId = env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim();
  const webhook = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!key || !priceId || !webhook) {
    return result(
      id,
      catalogLabel(id),
      'fail',
      0,
      'Billing on but Stripe key/price/webhook missing',
      {
        secretKey: secretLengthBand(env.STRIPE_SECRET_KEY),
        priceConfigured: Boolean(priceId),
        webhookConfigured: Boolean(webhook),
      },
    );
  }
  try {
    const { value, ms } = await timed(async (signal) => {
      const stripe = createStripe(env);
      // Stripe SDK does not take AbortSignal; race with timeout.
      return await Promise.race([
        stripe.prices.retrieve(priceId),
        new Promise<never>((_, reject) => {
          signal.addEventListener('abort', () => reject(new Error('Stripe probe timed out')));
        }),
      ]);
    });
    const offer = publicOffer(value);
    return result(
      id,
      catalogLabel(id),
      'pass',
      ms,
      `Price ${value.id} (${value.active ? 'active' : 'inactive'})`,
      {
        priceId: value.id,
        active: value.active,
        webhookConfigured: true,
        amountMinor: offer.monthly?.amount ?? null,
        currency: offer.monthly?.currency ?? null,
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Stripe error';
    return result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200));
  }
}

async function checkHibp(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'hibp.range';
  void env;
  try {
    const { value, ms } = await timed(async (signal) => {
      const res = await fetch('https://api.pwnedpasswords.com/range/00000', {
        method: 'GET',
        headers: { 'Add-Padding': 'true' },
        signal,
      });
      return res;
    });
    if (!value.ok) {
      return result(id, catalogLabel(id), 'warn', ms, `HIBP HTTP ${value.status}`);
    }
    return result(id, catalogLabel(id), 'pass', ms, 'Range API reachable');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'fetch failed';
    return result(id, catalogLabel(id), 'warn', 0, msg.slice(0, 200));
  }
}

async function checkAnalyticsAlerts(env: ApiEnv): Promise<HealthCheckResult> {
  const id = 'analytics.alerts';
  const envName = (env.ENVIRONMENT ?? '').toLowerCase();
  const analytics = env.ANALYTICS_ALERT_EMAIL?.trim();
  const traffic = env.TRAFFIC_ALERT_EMAIL?.trim();
  if (envName !== 'production' && envName !== 'staging') {
    return result(id, catalogLabel(id), 'skip', 0, 'Not staging/production', {
      analyticsConfigured: Boolean(analytics),
      trafficConfigured: Boolean(traffic),
    });
  }
  if (!analytics && !traffic) {
    return result(
      id,
      catalogLabel(id),
      envName === 'production' ? 'warn' : 'warn',
      0,
      'No ANALYTICS_ALERT_EMAIL or TRAFFIC_ALERT_EMAIL',
    );
  }
  return result(
    id,
    catalogLabel(id),
    'pass',
    0,
    [
      analytics ? 'analytics alert set' : null,
      traffic ? 'traffic alert set' : 'traffic falls back to analytics',
    ]
      .filter(Boolean)
      .join('; '),
    {
      analyticsConfigured: Boolean(analytics),
      trafficConfigured: Boolean(traffic),
    },
  );
}

type CheckFn = (pool: Pool, env: ApiEnv) => Promise<HealthCheckResult>;

const CHECK_RUNNERS: Record<string, CheckFn> = {
  'env.identity': async (_p, env) => checkEnvIdentity(env),
  'worker.healthz': async () => checkWorkerHealthz(),
  'neon.connect': checkNeonConnect,
  'neon.rls': checkNeonRls,
  'accounts.config': async (_p, env) => checkAccountsConfig(env),
  'resend.domains': async (_p, env) => checkResendDomains(env),
  'turnstile.verify': async (_p, env) => checkTurnstile(env),
  'google.oauth': async (_p, env) => checkGoogleOauth(env),
  'stripe.price': async (_p, env) => checkStripePrice(env),
  'hibp.range': async (_p, env) => checkHibp(env),
  'analytics.alerts': async (_p, env) => checkAnalyticsAlerts(env),
};

export async function runHealthChecks(
  pool: Pool,
  env: ApiEnv,
  ids?: string[] | undefined,
): Promise<HealthRunResponse> {
  const wanted =
    ids && ids.length > 0
      ? ids.filter((id) => (DEVTOOLS_HEALTH_CHECK_IDS as readonly string[]).includes(id))
      : [...DEVTOOLS_HEALTH_CHECK_IDS];

  const results: HealthCheckResult[] = [];
  for (const id of wanted) {
    const runner = CHECK_RUNNERS[id];
    if (!runner) {
      results.push(result(id, id, 'fail', 0, 'Unknown check id'));
      continue;
    }
    try {
      results.push(await runner(pool, env));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'check crashed';
      results.push(result(id, catalogLabel(id), 'fail', 0, msg.slice(0, 200)));
    }
  }

  return {
    ok: true,
    ranAt: new Date().toISOString(),
    results,
    summary: summarizeHealthResults(results),
  };
}

/** Single neon.rls check for the legacy RLS probe endpoint. */
export async function runNeonRlsProbe(
  pool: Pool,
  env: ApiEnv,
): Promise<{
  ok: true;
  passed: boolean;
  checks: Record<string, unknown>;
  note: string;
}> {
  const r = await checkNeonRls(pool, env);
  return {
    ok: true,
    passed: r.status === 'pass',
    checks: {
      forceRlsTables: r.meta?.forceRlsTables,
      encoreAppAuthDenied: r.meta?.encoreAppAuthDenied,
      poolOk: r.status !== 'fail' || r.meta?.forceRlsTables != null,
      detail: r.detail,
    },
    note: 'Full vitest RLS suite runs in CI via npm run test:rls; this endpoint probes live DB policy health.',
  };
}
