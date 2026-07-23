import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import {
  analyticsIngestRequestSchema,
  analyticsIngestResponseSchema,
  archiveResponseSchema,
  authUserSchema,
  canAccessAdminPanel,
  claimResponseSchema,
  healthResponseSchema,
  playRequestSchema,
  playResponseSchema,
  sessionResponseSchema,
  shareResponseSchema,
  statsResponseSchema,
  type HealthResponse,
  type SessionResponse,
} from '@encore/shared';
import type { ApiEnv, SessionVariables } from './env.js';
import { accountsEnabled, webOrigin } from './env.js';
import { signValue, verifySignedValue } from './lib/crypto.js';
import { createDbPool, insertSession } from './db/client.js';
import type { Pool } from '@neondatabase/serverless';
import { requireDb, requireSession } from './middleware/session.js';
import { rateLimitPlays } from './middleware/rate-limit.js';
import { startPlay, completePlay, failPlay, getPlayById } from './services/plays.js';
import { getStats, getArchive } from './services/stats.js';
import { claimSession } from './services/auth.js';
import { createAuth } from './auth/auth.js';
import { adminRoutes } from './routes/admin.js';
import { syncBootstrapRole } from './services/roles.js';
import { ingestAnalytics, mergeVisitorToUser } from './services/analytics-ingest.js';
import { runAnalyticsJobs } from './services/analytics-jobs.js';

type AppEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const app = new Hono<AppEnv>();

app.use('*', async (c, next) => {
  const origin = webOrigin(c.env);
  return cors({
    origin: [origin, 'http://localhost:5173'],
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
  })(c, next);
});

function sessionSecret(env: ApiEnv): string {
  return env.SESSION_SECRET ?? 'dev-insecure-session-secret';
}

app.get('/v1/healthz', (c) => {
  const body: HealthResponse = healthResponseSchema.parse({ ok: true });
  return c.json(body);
});

/** Better Auth handler — password, magic link, verify, reset */
app.on(['POST', 'GET'], '/api/auth/*', async (c) => {
  if (!accountsEnabled(c.env)) {
    return c.json({ error: 'Accounts disabled' }, 403);
  }
  const url = c.env.DATABASE_URL?.trim();
  if (!url) {
    return c.json({ error: 'Database not configured' }, 503);
  }
  const pool = createDbPool(url);
  const auth = createAuth(c.env, pool, (p) => c.executionCtx.waitUntil(p));
  return auth.handler(c.req.raw);
});

app.post('/v1/session', requireDb, async (c) => {
  const secret = sessionSecret(c.env);
  const db = c.get('db');
  const existingId = await verifySignedValue(getCookie(c, 'encore_session'), secret);

  if (existingId) {
    await insertSession(db, existingId);
    const body: SessionResponse = sessionResponseSchema.parse({
      sessionId: existingId,
      createdAt: new Date().toISOString(),
      accountsEnabled: accountsEnabled(c.env),
    });
    return c.json(body);
  }

  const sessionId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await insertSession(db, sessionId);
  const signature = await signValue(sessionId, secret);

  setCookie(c, 'encore_session', `${sessionId}.${signature}`, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: c.req.url.startsWith('https'),
    maxAge: 60 * 60 * 24 * 365,
  });

  const body: SessionResponse = sessionResponseSchema.parse({
    sessionId,
    createdAt,
    accountsEnabled: accountsEnabled(c.env),
  });
  return c.json(body);
});

app.use('/v1/analytics/*', requireDb, requireSession);
app.post('/v1/analytics/ingest', async (c) => {
  const parsed = analyticsIngestRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  const cf = (c.req.raw as Request & { cf?: { country?: string; botManagement?: { score?: number } } })
    .cf;
  const result = await ingestAnalytics(
    c.get('db'),
    {
      sessionId: c.get('sessionId'),
      userId: c.get('userId'),
      role: c.get('role'),
      ip: c.req.header('cf-connecting-ip') ?? null,
      userAgent: c.req.header('user-agent') ?? null,
      geoCountry: cf?.country ?? c.req.header('cf-ipcountry') ?? null,
      cfBotScore: cf?.botManagement?.score ?? null,
    },
    parsed.data,
  );

  const secret = sessionSecret(c.env);
  const existingVid = await verifySignedValue(getCookie(c, 'encore_vid'), secret);
  if (!existingVid || existingVid !== result.visitorId) {
    const signature = await signValue(result.visitorId, secret);
    setCookie(c, 'encore_vid', `${result.visitorId}.${signature}`, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      secure: c.req.url.startsWith('https'),
      maxAge: 60 * 60 * 24 * 400,
    });
  }

  const body = analyticsIngestResponseSchema.parse({
    ok: true as const,
    visitorId: result.visitorId,
    accepted: result.accepted,
    duplicates: result.duplicates,
    rejected: result.rejected,
    isNewVisitor: result.isNewVisitor,
  });
  return c.json(body);
});

app.use('/v1/plays', requireDb, requireSession, rateLimitPlays);
app.post('/v1/plays', async (c) => {
  const parsed = playRequestSchema.safeParse(await c.req.json());
  if (!parsed.success)
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);

  const db = c.get('db');
  const sessionId = c.get('sessionId');
  const userId = c.get('userId');

  try {
    let play;
    if (parsed.data.action === 'start') {
      play = await startPlay(db, sessionId, userId, parsed.data);
    } else if (parsed.data.action === 'complete') {
      play = await completePlay(db, sessionId, userId, parsed.data);
    } else {
      play = await failPlay(db, sessionId, userId, parsed.data);
    }
    const body = playResponseSchema.parse({ play });
    return c.json(body);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Play failed';
    return c.json({ error: message }, 404);
  }
});

app.use('/v1/stats/*', requireDb, requireSession);
app.get('/v1/stats/:game', async (c) => {
  const db = c.get('db');
  const stats = await getStats(db, c.get('sessionId'), c.get('userId'), c.req.param('game'));
  const body = statsResponseSchema.parse(stats);
  return c.json(body);
});

app.use('/v1/archive/*', requireDb, requireSession);
app.get('/v1/archive/:game', async (c) => {
  const db = c.get('db');
  const archive = await getArchive(db, c.get('sessionId'), c.get('userId'), c.req.param('game'));
  const body = archiveResponseSchema.parse(archive);
  return c.json(body);
});

app.use('/v1/share/*', requireDb, requireSession);
app.get('/v1/share/:playId', async (c) => {
  const db = c.get('db');
  const play = await getPlayById(db, c.get('sessionId'), c.get('userId'), c.req.param('playId'));
  if (!play) return c.json({ error: 'Not found' }, 404);

  const origin = webOrigin(c.env);
  const body = shareResponseSchema.parse({
    playId: play.id,
    gameId: play.gameId,
    mode: play.mode,
    difficulty: play.difficulty,
    ...(play.date ? { date: play.date } : {}),
    seed: play.seed,
    elapsedMs: play.elapsedMs,
    shareUrl: `${origin}/${play.gameId}`,
  });
  return c.json(body);
});

app.post('/v1/auth/sign-out', async (c) => {
  deleteCookie(c, 'encore_user', { path: '/' });
  if (accountsEnabled(c.env) && c.env.DATABASE_URL) {
    try {
      const auth = createAuth(c.env, createDbPool(c.env.DATABASE_URL));
      await auth.api.signOut({ headers: c.req.raw.headers });
    } catch {
      // ignore — cookie clear is enough for client
    }
  }
  return c.json({ ok: true });
});

app.post('/v1/auth/claim', requireDb, requireSession, async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);

  const db = c.get('db');
  const result = await claimSession(db, c.get('sessionId'), userId);
  const secret = sessionSecret(c.env);
  const visitorId = await verifySignedValue(getCookie(c, 'encore_vid'), secret);
  if (visitorId) {
    await mergeVisitorToUser(
      db,
      visitorId,
      userId,
      canAccessAdminPanel(c.get('role') ?? 'user'),
    ).catch(() => undefined);
  }
  const body = claimResponseSchema.parse({ userId, ...result });
  return c.json(body);
});

/** Current Better Auth session (for web shell). */
app.get('/v1/auth/me', requireDb, async (c) => {
  if (!accountsEnabled(c.env)) {
    return c.json({ user: null, accountsEnabled: false });
  }
  const pool = c.get('db');
  const auth = createAuth(c.env, pool);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ user: null, accountsEnabled: true });
  }
  const role = await syncBootstrapRole(pool, c.env, session.user.id, session.user.email);
  const user = authUserSchema.parse({
    id: session.user.id,
    email: session.user.email,
    emailVerified: Boolean(session.user.emailVerified),
    name: session.user.name ?? '',
    role,
  });
  return c.json({
    accountsEnabled: true,
    user,
    canAccessAdminPanel: canAccessAdminPanel(role),
  });
});

/**
 * Staff admin API — privileged owner-DB path (see routes/admin.ts).
 */
app.route('/v1/admin', adminRoutes);

const worker = Object.assign(app, {
  async scheduled(_event: ScheduledEvent, env: ApiEnv, ctx: ExecutionContext) {
    ctx.waitUntil(runAnalyticsJobs(env));
  },
});

export default worker;
