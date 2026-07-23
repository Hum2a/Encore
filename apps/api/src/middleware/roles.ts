import { createMiddleware } from 'hono/factory';
import { canAccessAdminPanel, parseRole, type Role } from '@encore/shared';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import { createAuth } from '../auth/auth.js';
import { createDbPool } from '../db/client.js';
import { getUserRole, syncBootstrapRole } from '../services/roles.js';

export type RoleVariables = {
  role: Role | null;
};

/**
 * Resolve Better Auth session → userId + role (optional play session).
 * Applies DEVELOPER_EMAILS / ADMIN_EMAILS bootstrap elevation.
 */
export const resolveAuthRole = createMiddleware<{
  Bindings: ApiEnv;
  Variables: SessionVariables & RoleVariables & { db?: ReturnType<typeof createDbPool> };
}>(async (c, next) => {
  c.set('role', null);
  if (!accountsEnabled(c.env)) {
    await next();
    return;
  }

  const url = c.env.DATABASE_URL?.trim();
  if (!url) {
    await next();
    return;
  }

  const pool = c.get('db') ?? createDbPool(url);
  try {
    const auth = createAuth(c.env, pool);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session?.user?.id) {
      await next();
      return;
    }

    const userId = session.user.id;
    const email = session.user.email;
    let role = parseRole(
      (session.user as { role?: unknown }).role ?? (await getUserRole(pool, userId)),
    );
    role = await syncBootstrapRole(pool, c.env, userId, email);

    c.set('userId', userId);
    c.set('role', role);
  } catch {
    // leave role null
  }
  await next();
});

/** Admin panel + future privileged routes: admin or developer only. */
export const requireStaff = createMiddleware<{
  Bindings: ApiEnv;
  Variables: SessionVariables & RoleVariables;
}>(async (c, next) => {
  const role = c.get('role');
  if (!role || !canAccessAdminPanel(role)) {
    return c.json({ error: 'Forbidden', code: 'STAFF_REQUIRED' }, 403);
  }
  await next();
});
