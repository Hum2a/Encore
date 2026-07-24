/** Allowlisted Worker secrets pushed by `secrets:sync` (never plain wrangler [vars]). */
export const WORKER_SECRET_KEYS = [
  'SESSION_SECRET',
  'BETTER_AUTH_SECRET',
  'DATABASE_URL',
  'RESEND_API_KEY',
  'CRON_SECRET',
  'TURNSTILE_SECRET_KEY',
  'GOOGLE_CLIENT_SECRET',
  'ANALYTICS_IP_SALT',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
];

/**
 * Secrets Encore can safely mint/rotate locally.
 * Never includes third-party credentials (Better Auth secret, Neon, Resend, Turnstile, Google).
 */
export const ROTATABLE_SECRET_KEYS = ['SESSION_SECRET', 'CRON_SECRET', 'ANALYTICS_IP_SALT'];

/** Keys that should be non-empty before staging/prod go-live. */
export const WORKER_SECRET_REQUIRED = ['SESSION_SECRET', 'DATABASE_URL'];

export const WRANGLER_CONFIG = 'apps/api/wrangler.toml';

export function unquoteEnvValue(value) {
  const v = value.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}
