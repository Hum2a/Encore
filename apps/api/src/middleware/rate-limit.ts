import { createMiddleware } from 'hono/factory';
import type { SessionVariables } from '../env.js';

/**
 * In-memory counters — durable only within a single Worker isolate.
 * Fine as a soft brake; for edge-wide auth limits prefer Cloudflare Rate Limiting
 * (or WAF) in front of `/api/auth/*` and `/v1/auth/*` (see ENV.md).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_PLAYS = 30;
const MAX_AUTH = 10;
const MAX_CONTACT = 5;
const MAX_PROGRESS = 60;

function rateLimit(key: string, max: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };

  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + WINDOW_MS;
  }

  bucket.count += 1;
  buckets.set(key, bucket);
  return bucket.count <= max;
}

export const rateLimitPlays = createMiddleware<{ Variables: SessionVariables }>(async (c, next) => {
  const sessionId = c.get('sessionId');
  const key = `plays:${sessionId ?? c.req.header('cf-connecting-ip') ?? 'anon'}`;
  if (!rateLimit(key, MAX_PLAYS)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }
  await next();
});

export const rateLimitAuth = createMiddleware(async (c, next) => {
  const key = `auth:${c.req.header('cf-connecting-ip') ?? 'anon'}`;
  if (!rateLimit(key, MAX_AUTH)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }
  await next();
});

/** Softer limit for catalogue / play-state sync (not the auth 10/min bucket). */
export const rateLimitProgress = createMiddleware(async (c, next) => {
  const key = `progress:${c.req.header('cf-connecting-ip') ?? 'anon'}`;
  if (!rateLimit(key, MAX_PROGRESS)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }
  await next();
});

export const rateLimitContact = createMiddleware(async (c, next) => {
  const key = `contact:${c.req.header('cf-connecting-ip') ?? 'anon'}`;
  if (!rateLimit(key, MAX_CONTACT)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }
  await next();
});
