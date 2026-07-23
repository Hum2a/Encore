import type { ApiEnv } from '../env.js';
import { isDevelopment } from '../lib/secrets.js';

/** Verify Cloudflare Turnstile token. Skips in development when secret unset. */
export async function verifyTurnstile(
  env: ApiEnv,
  token: string | undefined,
  ip: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    if (isDevelopment(env)) return { ok: true };
    return { ok: false, error: 'Bot check unavailable' };
  }
  if (!token?.trim()) return { ok: false, error: 'Bot check required' };

  const body = new URLSearchParams();
  body.set('secret', secret);
  body.set('response', token);
  if (ip) body.set('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return { ok: false, error: 'Bot check failed' };
  const json = (await res.json()) as { success?: boolean };
  if (!json.success) return { ok: false, error: 'Bot check failed' };
  return { ok: true };
}
