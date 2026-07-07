import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv, SessionVariables } from '../env.js';
import { verifySignedValue } from '../lib/crypto.js';
import { createDbPool, insertSession, touchSession } from '../db/client.js';

type DbVariables = SessionVariables & { db: Pool };

function sessionSecret(env: ApiEnv): string {
  return env.SESSION_SECRET ?? 'dev-insecure-session-secret';
}

export const requireDb = createMiddleware<{ Bindings: ApiEnv; Variables: { db: Pool } }>(
  async (c, next) => {
    const url = c.env.DATABASE_URL?.trim();
    if (!url) {
      return c.json({ error: 'Database not configured' }, 503);
    }
    c.set('db', createDbPool(url));
    await next();
  },
);

export const requireSession = createMiddleware<{ Bindings: ApiEnv; Variables: DbVariables }>(
  async (c, next) => {
    const secret = sessionSecret(c.env);
    const sessionId = await verifySignedValue(getCookie(c, 'encore_session'), secret);
    if (!sessionId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const userId = await verifySignedValue(getCookie(c, 'encore_user'), secret);
    const db = c.get('db');

    try {
      await insertSession(db, sessionId);
      await touchSession(db, sessionId);
    } catch {
      return c.json({ error: 'Database error' }, 503);
    }

    c.set('sessionId', sessionId);
    c.set('userId', userId);
    await next();
  },
);
