export type ApiEnv = {
  SESSION_SECRET?: string;
  BETTER_AUTH_SECRET?: string;
  DATABASE_URL?: string;
  ENABLE_ACCOUNTS?: string;
  WEB_ORIGIN?: string;
  VERSION?: string;
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  /** Workers Static Assets binding (SPA). Present when deployed with [assets]. */
  ASSETS?: Fetcher;
};

export type SessionVariables = {
  sessionId: string;
  userId: string | null;
};

export function accountsEnabled(env: ApiEnv): boolean {
  return env.ENABLE_ACCOUNTS === 'true' || env.ENABLE_ACCOUNTS === '1';
}

export function webOrigin(env: ApiEnv): string {
  return env.WEB_ORIGIN ?? 'http://localhost:5173';
}
