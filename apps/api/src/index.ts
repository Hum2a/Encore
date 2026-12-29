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
import { allowedOrigins, requireSigningSecrets, sessionSecret } from './lib/secrets.js';
import { serveStaticAsset } from './lib/serve-static-asset.js';
import { serveSummit } from './lib/summit-meta.js';
import { createDbPool, insertSession } from './db/client.js';
import type { Pool } from '@neondatabase/serverless';
import { requireDb, requireSession } from './middleware/session.js';
import { rejectBotsEarly } from './middleware/bot-guard.js';
import { rateLimitAuth, rateLimitPlays } from './middleware/rate-limit.js';
import { securityHeaders } from './middleware/security-headers.js';
import { startPlay, completePlay, failPlay, getPlayById } from './services/plays.js';
import { BattleRejected } from './services/summit-battles.js';
import { fetchSummitOverride } from './services/summit-dailies.js';
import { getStats, getArchive } from './services/stats.js';
import { fetchDailyPuzzle, fetchPracticePuzzle, isSummitChallengeId } from './services/puzzles.js';
import { fetchGlyphOverride } from './services/glyph-dailies.js';
import { isGlyphGameId } from '@encore/game-glyph';
import { ClaimConflictError, claimSession } from './services/auth.js';
import { createAuth } from './auth/auth.js';
import { forwardSessionCookies } from './auth/forward-session-cookies.js';
import { adminRoutes } from './routes/admin.js';
import { contactRoutes } from './routes/contact.js';
import { accountRoutes } from './routes/account.js';
import { billingRoutes } from './routes/billing.js';
import { friendsRoutes, leaderboardRoutes } from './routes/leaderboard.js';
import { summitRoutes } from './routes/summit.js';
import { syncBootstrapRole } from './services/roles.js';
import { ingestAnalytics, mergeVisitorToUser } from './services/analytics-ingest.js';
import { runScheduledJobs } from './services/auth-jobs.js';
import { verifyTurnstile } from './services/turnstile.js';
import { assertNotLocked, clearLoginFailures, recordLoginFailure } from './services/lockout.js';
import { assertPasswordAllowed } from './services/password-policy.js';
import { isUserSoftDeleted } from './services/account.js';

type AppEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const app = new Hono<AppEnv>();

/** Apex canonical: www → apex (and staging www if ever used). */
app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === 'www.encore.casa') {
    url.hostname = 'encore.casa';
    return c.redirect(url.toString(), 301);
  }
  await next();
});

app.use('*', async (c, next) => {
  const secrets = requireSigningSecrets(c.env);
  const path = c.req.path;
  const skipSecrets = path.startsWith('/v1/healthz') || path.startsWith('/assets/');
  if (!secrets.ok && !skipSecrets) {
    return c.json({ error: secrets.error }, 503);
  }
  return cors({
    origin: allowedOrigins(c.env),
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  })(c, next);
});

app.use('*', securityHeaders);

/** Hashed Vite chunks — never SPA-fallback to HTML (immutable CDN poison). */
app.on(['GET', 'HEAD'], '/assets/*', (c) => serveStaticAsset(c.req.raw, c.env.ASSETS));

/** Summit pages get their own title and social card (crawlers do not run JS). */
app.on(['GET', 'HEAD'], ['/summit', '/summit/*'], (c) => serveSummit(c.req.raw, c.env.ASSETS));

async function issuePlaySessionCookie(
  c: { req: { url: string }; header: (...args: never[]) => unknown },
  env: ApiEnv,
  sessionId: string,
) {
  const signature = await signValue(sessionId, sessionSecret(env));
  setCookie(c as never, 'encore_session', `${sessionId}.${signature}`, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: c.req.url.startsWith('https'),
    maxAge: 60 * 60 * 24 * 365,
  });
}

app.get('/v1/healthz', (c) => {
  const body: HealthResponse = healthResponseSchema.parse({ ok: true });
  return c.json(body);
});

/** Better Auth handler — password, magic link, verify, reset, OAuth, 2FA */
app.on(['POST', 'GET'], '/api/auth/*', rateLimitAuth, async (c) => {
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

/**
 * Preflight before BA client calls: Turnstile + lockout + optional password policy.
 * Body: { action, email?, password?, turnstileToken? }
 */
app.post('/v1/auth/preflight', requireDb, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const action = String(body.action ?? '');
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase();
  const password = typeof body.password === 'string' ? body.password : undefined;
  const turnstileToken = typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined;
  const ip = c.req.header('cf-connecting-ip') ?? null;

  const ts = await verifyTurnstile(c.env, turnstileToken, ip);
  if (!ts.ok) return c.json({ error: ts.error, code: 'TURNSTILE' }, 400);

  if (email && (action === 'sign-in' || action === 'magic' || action === 'reset')) {
    const lock = await assertNotLocked(c.get('db'), email, ip);
    if (lock.locked) {
      return c.json(
        {
          error: 'Too many attempts. Try again later.',
          code: 'LOCKED',
          retryAfterSec: lock.retryAfterSec,
        },
        429,
      );
    }
  }

  if (password && (action === 'sign-up' || action === 'reset' || action === 'change-password')) {
    const policy = await assertPasswordAllowed(password);
    if (!policy.ok) return c.json({ error: policy.error, code: 'PASSWORD' }, 400);
  }

  return c.json({ ok: true });
});

app.post('/v1/auth/login-result', requireDb, rateLimitAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase();
  const ok = Boolean(body.ok);
  const ip = c.req.header('cf-connecting-ip') ?? null;
  if (!email) return c.json({ ok: true });
  if (ok) await clearLoginFailures(c.get('db'), email, ip);
  else await recordLoginFailure(c.get('db'), email, ip);
  return c.json({ ok: true });
});

app.post('/v1/session', rejectBotsEarly, requireDb, async (c) => {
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
  await issuePlaySessionCookie(c, c.env, sessionId);

  const body: SessionResponse = sessionResponseSchema.parse({
    sessionId,
    createdAt,
    accountsEnabled: accountsEnabled(c.env),
  });
  return c.json(body);
});

app.use('/v1/analytics/*', rejectBotsEarly, requireDb, requireSession);
app.post('/v1/analytics/ingest', async (c) => {
  const parsed = analyticsIngestRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  const cf = (
    c.req.raw as Request & { cf?: { country?: string; botManagement?: { score?: number } } }
  ).cf;
  const secret = sessionSecret(c.env);
  const cookieVisitorId = await verifySignedValue(getCookie(c, 'encore_vid'), secret);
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
      cookieVisitorId,
    },
    parsed.data,
  );

  const existingVid = cookieVisitorId;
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

app.use('/v1/plays', rejectBotsEarly, requireDb, requireSession, rateLimitPlays);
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
    return c.json({ error: message }, err instanceof BattleRejected ? 400 : 404);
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

/** Weave (and future pool games): resolve encoded puzzle from daily_index / puzzle_pool. */
app.use('/v1/puzzles/*', requireDb, requireSession);
app.get('/v1/puzzles/:game', async (c) => {
  const gameId = c.req.param('game');
  const difficulty = c.req.query('difficulty') ?? 'easy';
  const mode = c.req.query('mode') ?? 'daily';
  const date = c.req.query('date');
  const token = c.req.query('token');
  const db = c.get('db');
  const sessionId = c.get('sessionId');
  const userId = c.get('userId');

  if (isGlyphGameId(gameId)) {
    if ((mode === 'daily' || mode === 'archive') && date) {
      const puzzle = await fetchGlyphOverride(db, sessionId, userId, gameId, date, difficulty);
      if (!puzzle) return c.json({ error: 'No daily puzzle' }, 404);
      return c.json(puzzle);
    }
    return c.json({ error: 'mode+date required for Glyph dailies' }, 400);
  }

  // Summit: a staff override (summit_daily_overrides); 404 means the client generates.
  // Practice never comes from the pool (it rerolls seeds client-side).
  if (isSummitChallengeId(gameId)) {
    if ((mode === 'daily' || mode === 'archive') && date) {
      const puzzle = await fetchSummitOverride(db, sessionId, userId, gameId, date);
      if (!puzzle) return c.json({ error: 'No daily override' }, 404);
      return c.json(puzzle);
    }
    return c.json({ error: 'mode+date required for Summit dailies' }, 400);
  }

  if (mode === 'practice' && token) {
    const puzzle = await fetchPracticePuzzle(db, sessionId, userId, gameId, difficulty, token);
    if (!puzzle) return c.json({ error: 'No pool puzzle' }, 404);
    return c.json(puzzle);
  }

  if ((mode === 'daily' || mode === 'archive') && date) {
    const puzzle = await fetchDailyPuzzle(db, sessionId, userId, gameId, date, difficulty);
    if (!puzzle) return c.json({ error: 'No daily puzzle' }, 404);
    return c.json(puzzle);
  }

  return c.json({ error: 'mode+date or mode=practice+token required' }, 400);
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
    shareUrl: `${origin}/${play.gameId}?via=share`,
  });
  return c.json(body);
});

app.post('/v1/auth/sign-out', requireDb, rateLimitAuth, async (c) => {
  deleteCookie(c, 'encore_user', { path: '/' });
  if (accountsEnabled(c.env) && c.env.DATABASE_URL) {
    try {
      const auth = createAuth(c.env, createDbPool(c.env.DATABASE_URL));
      await auth.api.signOut({ headers: c.req.raw.headers });
    } catch {
      /* ignore */
    }
  }
  // Rotate play session so the signed-out browser gets a fresh anon identity.
  const newId = crypto.randomUUID();
  await insertSession(c.get('db'), newId);
  await issuePlaySessionCookie(c, c.env, newId);
  return c.json({ ok: true, sessionId: newId });
});

app.post('/v1/auth/claim', requireDb, requireSession, rateLimitAuth, async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId)) {
    return c.json({ error: 'Account pending deletion', code: 'ACCOUNT_DELETED' }, 403);
  }

  const db = c.get('db');
  try {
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
  } catch (err) {
    if (err instanceof ClaimConflictError) {
      return c.json({ error: err.message, code: 'CLAIM_CONFLICT' }, 409);
    }
    throw err;
  }
});

app.get('/v1/auth/me', requireDb, async (c) => {
  const { betaCapability } = await import('./services/beta.js');
  const noBeta = betaCapability(false);
  const authMeta = {
    turnstileSiteKey: c.env.TURNSTILE_SITE_KEY ?? null,
    googleEnabled: Boolean(c.env.GOOGLE_CLIENT_ID?.trim() && c.env.GOOGLE_CLIENT_SECRET?.trim()),
  };
  if (!accountsEnabled(c.env)) {
    return c.json({ user: null, accountsEnabled: false, ...noBeta, ...authMeta });
  }
  const pool = c.get('db');
  const auth = createAuth(c.env, pool);
  const { headers: sessionHeaders, response: session } = await auth.api.getSession({
    headers: c.req.raw.headers,
    returnHeaders: true,
  });
  forwardSessionCookies(c, sessionHeaders);
  if (!session) {
    return c.json({ user: null, accountsEnabled: true, ...noBeta, ...authMeta });
  }
  if (await isUserSoftDeleted(pool, session.user.id)) {
    return c.json({
      user: null,
      accountsEnabled: true,
      accountPendingDeletion: true,
      ...noBeta,
      ...authMeta,
    });
  }
  const role = await syncBootstrapRole(pool, c.env, session.user.id, session.user.email);
  const { syncBootstrapBeta } = await import('./services/beta.js');
  const isBetaTester = await syncBootstrapBeta(pool, c.env, session.user.id, session.user.email);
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
    ...betaCapability(isBetaTester),
    ...authMeta,
  });
});

app.route('/v1/account', accountRoutes);
app.route('/v1/billing', billingRoutes);
app.route('/v1/contact', contactRoutes);
app.route('/v1/leaderboard', leaderboardRoutes);
app.route('/v1/friends', friendsRoutes);
app.route('/v1/summit', summitRoutes);
app.route('/v1/admin', adminRoutes);

const worker = Object.assign(app, {
  async scheduled(_event: ScheduledEvent, env: ApiEnv, ctx: ExecutionContext) {
    ctx.waitUntil(runScheduledJobs(env));
  },
});

export default worker;
