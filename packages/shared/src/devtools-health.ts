import { z } from 'zod';

export const HEALTH_STATUSES = ['pass', 'warn', 'fail', 'skip'] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

export const healthStatusSchema = z.enum(HEALTH_STATUSES);

export const healthCheckResultSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  status: healthStatusSchema,
  ms: z.number().nonnegative(),
  detail: z.string().optional(),
  meta: z.record(z.unknown()).optional(),
});
export type HealthCheckResult = z.infer<typeof healthCheckResultSchema>;

export const healthCheckCatalogEntrySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  /** True when the check may call a third-party or DB. */
  live: z.boolean(),
  description: z.string().min(1),
});
export type HealthCheckCatalogEntry = z.infer<typeof healthCheckCatalogEntrySchema>;

/** Stable catalog for GET /v1/admin/devtools/health (no network). */
export const DEVTOOLS_HEALTH_CATALOG: readonly HealthCheckCatalogEntry[] = [
  {
    id: 'env.identity',
    label: 'Environment identity',
    live: false,
    description: 'ENVIRONMENT, VERSION, WEB_ORIGIN',
  },
  {
    id: 'worker.healthz',
    label: 'Worker liveness',
    live: false,
    description: 'In-process health signal',
  },
  {
    id: 'neon.connect',
    label: 'Neon connectivity',
    live: true,
    description: 'SELECT 1 + DATABASE_URL hostname',
  },
  {
    id: 'neon.rls',
    label: 'Neon RLS catalog',
    live: true,
    description: 'FORCE RLS count + encore_app auth deny',
  },
  {
    id: 'accounts.config',
    label: 'Accounts / session secrets',
    live: false,
    description: 'ENABLE_ACCOUNTS + secret length bands',
  },
  {
    id: 'resend.domains',
    label: 'Resend domains',
    live: true,
    description: 'API key + verified encore.casa domain',
  },
  {
    id: 'turnstile.verify',
    label: 'Turnstile siteverify',
    live: true,
    description: 'Dummy token against Cloudflare siteverify',
  },
  {
    id: 'google.oauth',
    label: 'Google OAuth config',
    live: false,
    description: 'Client id + secret both set or neither',
  },
  {
    id: 'stripe.price',
    label: 'Stripe Premium price',
    live: true,
    description: 'prices.retrieve when billing enabled',
  },
  {
    id: 'hibp.range',
    label: 'Have I Been Pwned',
    live: true,
    description: 'Range API reachability (warn-only)',
  },
  {
    id: 'analytics.alerts',
    label: 'Analytics alert emails',
    live: false,
    description: 'ANALYTICS_ALERT_EMAIL / TRAFFIC_ALERT_EMAIL',
  },
] as const;

export const DEVTOOLS_HEALTH_CHECK_IDS = DEVTOOLS_HEALTH_CATALOG.map((c) => c.id);

export const healthRunRequestSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
});
export type HealthRunRequest = z.infer<typeof healthRunRequestSchema>;

export const healthRunResponseSchema = z.object({
  ok: z.literal(true),
  ranAt: z.string().datetime(),
  results: z.array(healthCheckResultSchema),
  summary: z.object({
    pass: z.number().int().nonnegative(),
    warn: z.number().int().nonnegative(),
    fail: z.number().int().nonnegative(),
    skip: z.number().int().nonnegative(),
  }),
});
export type HealthRunResponse = z.infer<typeof healthRunResponseSchema>;

/** Turnstile siteverify error codes that mean the secret was accepted. */
export const TURNSTILE_EXPECTED_DUMMY_ERRORS = [
  'invalid-input-response',
  'missing-input-response',
  'timeout-or-duplicate',
] as const;

export function summarizeHealthResults(results: readonly HealthCheckResult[]): {
  pass: number;
  warn: number;
  fail: number;
  skip: number;
} {
  const summary = { pass: 0, warn: 0, fail: 0, skip: 0 };
  for (const r of results) {
    summary[r.status] += 1;
  }
  return summary;
}

/** Google OAuth: skip if neither, fail if only one side set. */
export function googleOauthConfigStatus(
  clientId: string | undefined,
  clientSecret: string | undefined,
): { status: HealthStatus; detail: string } {
  const id = Boolean(clientId?.trim());
  const secret = Boolean(clientSecret?.trim());
  if (!id && !secret) {
    return { status: 'skip', detail: 'Google OAuth not configured' };
  }
  if (id && secret) {
    return { status: 'pass', detail: 'Client id and secret both set' };
  }
  return {
    status: 'fail',
    detail: id ? 'GOOGLE_CLIENT_SECRET missing' : 'GOOGLE_CLIENT_ID missing',
  };
}

export function turnstileDummyProbeStatus(
  httpOk: boolean,
  errorCodes: readonly string[] | undefined,
): { status: HealthStatus; detail: string } {
  if (!httpOk) {
    return { status: 'fail', detail: 'siteverify HTTP error' };
  }
  const codes = errorCodes ?? [];
  if (codes.some((c) => (TURNSTILE_EXPECTED_DUMMY_ERRORS as readonly string[]).includes(c))) {
    return {
      status: 'pass',
      detail: `Secret accepted (${codes.join(', ') || 'expected failure'})`,
    };
  }
  if (codes.includes('invalid-input-secret') || codes.includes('missing-input-secret')) {
    return { status: 'fail', detail: `Secret rejected (${codes.join(', ')})` };
  }
  return {
    status: 'warn',
    detail: `Unexpected siteverify response (${codes.join(', ') || 'no error-codes'})`,
  };
}

/** Secret length bands only - never echo the value. */
export function secretLengthBand(value: string | undefined): 'missing' | 'short' | 'ok' {
  const v = value?.trim() ?? '';
  if (!v) return 'missing';
  if (v.length < 16) return 'short';
  return 'ok';
}
