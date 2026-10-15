import type { Role } from '@encore/shared';

export type ApiEnv = {
  SESSION_SECRET?: string;
  BETTER_AUTH_SECRET?: string;
  DATABASE_URL?: string;
  ENABLE_ACCOUNTS?: string;
  WEB_ORIGIN?: string;
  VERSION?: string;
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  /** Fallback from; prefer EMAIL_FROM_* per mail kind in staging/prod */
  EMAIL_FROM?: string;
  EMAIL_FROM_MAGIC?: string;
  EMAIL_FROM_VERIFY?: string;
  EMAIL_FROM_RESET?: string;
  /** Hourly new-visitor digest From; default Encore Traffic <traffic@encore.casa> */
  EMAIL_FROM_TRAFFIC?: string;
  /**
   * Comma-separated emails auto-elevated to `admin` on session resolve (never downgrades).
   * Prefer DEVELOPER_EMAILS for engineering access.
   */
  ADMIN_EMAILS?: string;
  /** Comma-separated emails auto-elevated to `developer` on session resolve. */
  DEVELOPER_EMAILS?: string;
  /**
   * Comma-separated emails granted `users.is_beta_tester` on session resolve
   * (upgrade-only; never revokes; staff roles do not imply beta).
   */
  BETA_TESTER_EMAILS?: string;
  /** Workers Static Assets binding (SPA). Present when deployed with [assets]. */
  ASSETS?: Fetcher;
  /** Resend destination for analytics alerts + weekly digests. */
  ANALYTICS_ALERT_EMAIL?: string;
  /** Resend destination for hourly new-visitor digests (falls back to ANALYTICS_ALERT_EMAIL). */
  TRAFFIC_ALERT_EMAIL?: string;
  /** Optional HMAC salt for IP hashing (defaults to SESSION_SECRET). */
  ANALYTICS_IP_SALT?: string;
  /** Soft-delete grace period in days (default 14). */
  ACCOUNT_DELETE_GRACE_DAYS?: string;
  /** Cloudflare Turnstile */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** Google OAuth */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Encore Premium (Stripe) */
  ENABLE_BILLING?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_PREMIUM_MONTHLY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
  /**
   * Summit server verification (D10): `true` re-simulates ranked battles in
   * the hourly cron. Needs the verify engine module deployed and a paid
   * Workers plan (CPU). `SUMMIT_VERIFY_BATCH` caps battles per run (20).
   */
  SUMMIT_SERVER_VERIFY?: string;
  SUMMIT_VERIFY_BATCH?: string;
};

export function summitVerifyEnabled(env: ApiEnv): boolean {
  return env.SUMMIT_SERVER_VERIFY === 'true' || env.SUMMIT_SERVER_VERIFY === '1';
}

export function billingEnabled(env: ApiEnv): boolean {
  return env.ENABLE_BILLING === 'true' || env.ENABLE_BILLING === '1';
}

export type SessionVariables = {
  sessionId: string;
  userId: string | null;
  role: Role | null;
};

export function accountsEnabled(env: ApiEnv): boolean {
  return env.ENABLE_ACCOUNTS === 'true' || env.ENABLE_ACCOUNTS === '1';
}

export function webOrigin(env: ApiEnv): string {
  return env.WEB_ORIGIN ?? 'http://localhost:5173';
}
