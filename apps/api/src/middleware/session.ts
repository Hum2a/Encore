import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import { verifySignedValue } from '../lib/crypto.js';
import { createDbPool, insertSession, touchSession } from '../db/client.js';
import { parseRole } from '@encore/shared';
import { createAuth } from '../auth/auth.js';
import { getUserRole, syncBootstrapRole } from '../services/roles.js';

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

/**
 * Resolve anon play session + Better Auth user (when accounts enabled).
 */
export const requireSession = createMiddleware<{ Bindings: ApiEnv; Variables: DbVariables }>(
  async (c, next) => {
    const secret = sessionSecret(c.env);
    const sessionId = await verifySignedValue(getCookie(c, 'encore_session'), secret);
    if (!sessionId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const db = c.get('db');
    let userId: string | null = null;
    let role: SessionVariables['role'] = null;
    let email: string | null = null;

    if (accountsEnabled(c.env)) {
      try {
        const auth = createAuth(c.env, db);
        const baSession = await auth.api.getSession({ headers: c.req.raw.headers });
        if (baSession?.user?.id) {
          userId = baSession.user.id;
          email = baSession.user.email;
          role = parseRole((baSession.user as { role?: unknown }).role);
        }
      } catch {
        // fall through — play as guest
      }
    }

    // Legacy encore_user cookie (pre-Better-Auth) still accepted for claim window
    if (!userId) {
      userId = await verifySignedValue(getCookie(c, 'encore_user'), secret);
    }

    if (userId) {
      try {
        role = role ?? (await getUserRole(db, userId));
        if (email) {
          role = await syncBootstrapRole(db, c.env, userId, email);
        }
      } catch {
        role = role ?? 'user';
      }
    }

    try {
      await insertSession(db, sessionId);
      await touchSession(db, sessionId);
    } catch {
      return c.json({ error: 'Database error' }, 503);
    }

    c.set('sessionId', sessionId);
    c.set('userId', userId);
    c.set('role', role);
    await next();
  },
);
