import { createMiddleware } from 'hono/factory';
import type { SessionVariables } from '../env.js';

const buckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;

export const rateLimitPlays = createMiddleware<{ Variables: SessionVariables }>(async (c, next) => {
  const sessionId = c.get('sessionId');
  const key = sessionId ?? c.req.header('cf-connecting-ip') ?? 'anon';
  const now = Date.now();
  const bucket = buckets.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };

  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + WINDOW_MS;
  }

  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count > MAX_REQUESTS) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }

  await next();
});
