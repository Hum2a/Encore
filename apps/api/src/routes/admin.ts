import { Hono } from 'hono';
import { canAssignRole, parseRole, roleSchema } from '@encore/shared';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import type { Pool } from '@neondatabase/serverless';
import { requireDb } from '../middleware/session.js';
import { requireStaff, resolveAuthRole, type RoleVariables } from '../middleware/roles.js';
import {
  adminSetUserRole,
  getAnalytics,
  getDiagnostics,
  getOverview,
  getPoolSummary,
  getUserDetail,
  listAudit,
  listDailyIndex,
  listEmailEvents,
  listOnline,
  listPlays,
  listUsers,
  recordEmailEvent,
  revokeBaSessions,
  upsertDailyIndex,
  wipePuzzlePool,
  writeAudit,
} from '../services/admin.js';
import { withAdminDb } from '../db/client.js';
import {
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.js';
import { webOrigin } from '../env.js';

type AdminEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & RoleVariables & { db: Pool };
};

const admin = new Hono<AdminEnv>();

admin.use('*', requireDb, resolveAuthRole, requireStaff);

function requireDeveloper(c: { get: (k: 'role') => string | null | undefined }) {
  return parseRole(c.get('role')) === 'developer';
}

admin.get('/me', (c) => {
  return c.json({
    ok: true as const,
    userId: c.get('userId'),
    role: parseRole(c.get('role')),
    canAccessAdminPanel: true,
  });
});

admin.get('/overview', async (c) => {
  const data = await getOverview(c.get('db'));
  return c.json({
    ...data,
    environment: c.env.ENVIRONMENT ?? 'development',
    accountsEnabled: accountsEnabled(c.env),
    resendConfigured: Boolean(c.env.RESEND_API_KEY),
    version: c.env.VERSION ?? '0.0.0',
  });
});

admin.get('/users', async (c) => {
  const q = c.req.query('q');
  const role = c.req.query('role');
  const verified = c.req.query('verified');
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0);
  const opts: {
    q?: string;
    role?: string;
    verified?: boolean;
    limit: number;
    offset: number;
  } = { limit, offset };
  if (q) opts.q = q;
  if (role) opts.role = role;
  if (verified !== undefined) opts.verified = verified === 'true';
  const data = await listUsers(c.get('db'), opts);
  return c.json(data);
});

admin.get('/users/:id', async (c) => {
  const detail = await getUserDetail(c.get('db'), c.req.param('id'));
  if (!detail) return c.json({ error: 'Not found' }, 404);
  return c.json(detail);
});

admin.patch('/users/:id/role', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = roleSchema.safeParse(body.role);
  if (!parsed.success) return c.json({ error: 'Invalid role' }, 400);
  const actorId = c.get('userId');
  const actorRole = parseRole(c.get('role'));
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const result = await adminSetUserRole(
    c.get('db'),
    actorId,
    actorRole,
    c.req.param('id'),
    parsed.data,
  );
  if (!result.ok) return c.json({ error: result.error }, result.status as 403 | 404);
  return c.json({ ok: true, role: result.role });
});

admin.post('/users/:id/revoke-sessions', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  await revokeBaSessions(c.get('db'), actorId, c.req.param('id'));
  return c.json({ ok: true });
});

admin.post('/users/:id/resend-verification', async (c) => {
  const detail = await getUserDetail(c.get('db'), c.req.param('id'));
  if (!detail) return c.json({ error: 'Not found' }, 404);
  const email = String(detail.user.email);
  const origin = webOrigin(c.env);
  const url = `${origin}/auth/verify`;
  const status = await sendVerificationEmail(c.env, email, url);
  await recordEmailEvent(c.get('db'), 'verify', email, status);
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(c.get('db'), async (q) => {
      await writeAudit(q, actorId, 'user.resend_verification', 'user', c.req.param('id'), {
        status,
      });
    });
  }
  return c.json({ ok: true, status });
});

admin.get('/online', async (c) => {
  const within = Math.min(Math.max(Number(c.req.query('within') ?? 5), 1), 60);
  return c.json(await listOnline(c.get('db'), within));
});

admin.get('/plays', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0);
  const opts: {
    gameId?: string;
    status?: string;
    sessionId?: string;
    email?: string;
    limit: number;
    offset: number;
  } = { limit, offset };
  const game = c.req.query('game');
  const status = c.req.query('status');
  const sessionId = c.req.query('sessionId');
  const email = c.req.query('email');
  if (game) opts.gameId = game;
  if (status) opts.status = status;
  if (sessionId) opts.sessionId = sessionId;
  if (email) opts.email = email;
  return c.json(await listPlays(c.get('db'), opts));
});

admin.get('/analytics', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 14), 1), 90);
  return c.json(await getAnalytics(c.get('db'), days));
});

admin.get('/audit', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0);
  return c.json(await listAudit(c.get('db'), limit, offset));
});

admin.get('/content/pool', async (c) => c.json(await getPoolSummary(c.get('db'))));

admin.get('/content/daily', async (c) => {
  return c.json(await listDailyIndex(c.get('db'), c.req.query('game') || undefined));
});

admin.put('/content/daily', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json();
  const gameId = String(body.gameId ?? '');
  const date = String(body.date ?? '');
  const difficulty = String(body.difficulty ?? '');
  if (!gameId || !date || !difficulty) return c.json({ error: 'Missing fields' }, 400);
  const entry: {
    gameId: string;
    date: string;
    difficulty: string;
    poolId?: string;
    seed?: string;
  } = { gameId, date, difficulty };
  if (body.poolId) entry.poolId = String(body.poolId);
  if (body.seed) entry.seed = String(body.seed);
  await upsertDailyIndex(c.get('db'), actorId, entry);
  return c.json({ ok: true });
});

admin.delete('/content/pool', async (c) => {
  if (!requireDeveloper(c)) return c.json({ error: 'Developer required', code: 'DEVELOPER_REQUIRED' }, 403);
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const gameId = c.req.query('game') || undefined;
  await wipePuzzlePool(c.get('db'), actorId, gameId);
  return c.json({ ok: true });
});

admin.get('/email/events', async (c) => {
  return c.json(await listEmailEvents(c.get('db'), c.req.query('kind') || undefined));
});

admin.post('/email/smoke', async (c) => {
  if (!requireDeveloper(c)) return c.json({ error: 'Developer required', code: 'DEVELOPER_REQUIRED' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const to = String(body.to ?? '').trim();
  if (!to.includes('@')) return c.json({ error: 'Valid to email required' }, 400);
  const origin = webOrigin(c.env);
  const results = {
    magic: await sendMagicLinkEmail(c.env, to, `${origin}/auth/magic?smoke=1`),
    verify: await sendVerificationEmail(c.env, to, `${origin}/auth/verify?smoke=1`),
    reset: await sendPasswordResetEmail(c.env, to, `${origin}/auth/reset?smoke=1`),
  };
  const pool = c.get('db');
  await recordEmailEvent(pool, 'magic', to, results.magic);
  await recordEmailEvent(pool, 'verify', to, results.verify);
  await recordEmailEvent(pool, 'reset', to, results.reset);
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(pool, async (q) => {
      await writeAudit(q, actorId, 'email.smoke', 'email', to, results);
    });
  }
  return c.json({ ok: true, results });
});

admin.get('/devtools/diagnostics', async (c) => {
  return c.json(await getDiagnostics(c.get('db'), c.env));
});

admin.post('/devtools/tests/rls', async (c) => {
  if (!requireDeveloper(c)) return c.json({ error: 'Developer required' }, 403);
  const envName = c.env.ENVIRONMENT ?? 'development';
  if (envName === 'production') {
    return c.json({ error: 'Blocked in production', code: 'PROD_BLOCKED' }, 403);
  }
  // Worker cannot spawn vitest; return a live catalog probe instead.
  const diag = await getDiagnostics(c.get('db'), c.env);
  const passed =
    diag.poolOk && diag.forceRlsTables >= 11 && diag.encoreAppAuthDenied;
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(c.get('db'), async (q) => {
      await writeAudit(q, actorId, 'devtools.tests.rls', 'diagnostics', undefined, { passed, diag });
    });
  }
  return c.json({
    ok: true,
    passed,
    checks: {
      forceRlsTables: diag.forceRlsTables,
      encoreAppAuthDenied: diag.encoreAppAuthDenied,
      poolOk: diag.poolOk,
    },
    note: 'Full vitest RLS suite runs in CI via npm run test:rls; this endpoint probes live DB policy health.',
  });
});

/** Assignable roles for the current actor (UI helper). */
admin.get('/roles/assignable', (c) => {
  const actor = parseRole(c.get('role'));
  const assignable = (['user', 'admin', 'developer'] as const).filter((r) => canAssignRole(actor, r));
  return c.json({ assignable });
});

export { admin as adminRoutes };
