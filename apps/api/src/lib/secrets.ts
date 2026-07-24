import type { ApiEnv } from '../env.js';

export function isDevelopment(env: ApiEnv): boolean {
  return (env.ENVIRONMENT ?? 'development') === 'development';
}

/** Fail closed outside development when signing secrets are missing. */
export function requireSigningSecrets(env: ApiEnv): { ok: true } | { ok: false; error: string } {
  if (isDevelopment(env)) return { ok: true };
  if (!env.SESSION_SECRET?.trim()) {
    return { ok: false, error: 'SESSION_SECRET required outside development' };
  }
  if (
    accountsNeedAuthSecret(env) &&
    !env.BETTER_AUTH_SECRET?.trim() &&
    !env.SESSION_SECRET?.trim()
  ) {
    return { ok: false, error: 'BETTER_AUTH_SECRET required when accounts enabled' };
  }
  return { ok: true };
}

function accountsNeedAuthSecret(env: ApiEnv): boolean {
  return env.ENABLE_ACCOUNTS === 'true' || env.ENABLE_ACCOUNTS === '1';
}

export function sessionSecret(env: ApiEnv): string {
  if (!isDevelopment(env) && !env.SESSION_SECRET?.trim()) {
    throw new Error('SESSION_SECRET required');
  }
  return env.SESSION_SECRET?.trim() || 'dev-insecure-session-secret';
}

export function authSecret(env: ApiEnv): string {
  const s = env.BETTER_AUTH_SECRET?.trim() || env.SESSION_SECRET?.trim();
  if (!isDevelopment(env) && !s) {
    throw new Error('BETTER_AUTH_SECRET required');
  }
  return s || 'dev-insecure-auth-secret';
}

/** CORS + BA trusted origins for the current environment. */
export function allowedOrigins(env: ApiEnv): string[] {
  const origin = env.WEB_ORIGIN ?? 'http://localhost:5173';
  const list = [origin];
  if (isDevelopment(env)) {
    list.push('http://localhost:5173', 'http://localhost:8787', 'http://127.0.0.1:5173');
  }
  return [...new Set(list)];
}
