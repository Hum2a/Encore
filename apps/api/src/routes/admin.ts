import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { canAssignRole, healthRunRequestSchema, parseRole, roleSchema } from '@encore/shared';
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
import {
  buildAnalyticsDigest,
  cleanupAnalytics,
  deleteUserAnalytics,
  deleteVisitorData,
  exportUserAnalytics,
  exportVisitorData,
  getAcquisitionBreakdown,
  getGameEngagement,
  getPlayPath,
  getProductFunnels,
  getProductTimeseries,
  getRetentionCohorts,
  getVisitorTimeline,
  listAnalyticsEvents,
  recomputeDailyRollups,
  searchVisitors,
} from '../services/analytics-admin.js';
import { exportIdentityBundle, hardPurgeUser } from '../services/account.js';
import { getEntitlement, giftCompPremium, revokeCompPremium } from '../services/billing.js';
import { adminSetUserBeta } from '../services/beta.js';
import {
  listHealthCatalog,
  runHealthChecks,
  runNeonRlsProbe,
} from '../services/devtools-health.js';
import {
  adminForceOptOut,
  adminHideBattleEntry,
  adminHideLeaderboardUser,
  getLeaderboardProfile,
} from '../services/leaderboard.js';
import {
  getContactSubmission,
  listContactSubmissions,
  listNotifyEmails,
  replaceNotifyEmails,
  updateContactStatus,
} from '../services/contact.js';
import { withAdminDb } from '../db/client.js';
import {
  listVerifyIssues,
  loadVerifyEngine,
  verifyRankedBattles,
} from '../services/summit-verify.js';
import {
  contactKindSchema,
  contactNotifyEmailsPutSchema,
  contactStatusSchema,
  type ContactKind,
  type ContactStatus,
} from '@encore/shared';
import {
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.js';
import { webOrigin } from '../env.js';
import {
  clearGlyphOverride,
  defaultGlyphCalendarRange,
  listGlyphCalendar,
  upsertGlyphOverride,
} from '../services/glyph-dailies.js';
import { GLYPH_GAME_IDS, isGlyphGameId } from '@encore/game-glyph';
import {
  SummitOverrideError,
  clearSummitOverride,
  defaultSummitRange,
  listSummitBattleEntries,
  listSummitCalendar,
  upsertSummitOverride,
} from '../services/summit-dailies.js';
import { isSummitChallengeId } from '../services/puzzles.js';
import {
  checkPoolDraft,
  getPoolDraft,
  listPoolDrafts,
  PoolDraftConflictError,
  savePoolDraft,
  submitPoolDraft,
} from '../services/summit-pool-drafts.js';
import { getPoolDraftGaps, getSummitDex } from '../services/summit-dex.js';
import { lookupSmogonSets, SmogonLookupError } from '../services/summit-smogon.js';
import { z } from 'zod';

type AdminEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & RoleVariables & { db: Pool };
};

const admin = new Hono<AdminEnv>();

admin.use('*', requireDb, resolveAuthRole, requireStaff);

admin.get('/summit/dex', (c) => c.json(getSummitDex()));

admin.get('/summit/smogon-sets', async (c) => {
  const format = c.req.query('format') ?? '';
  const species = (c.req.query('species') ?? '').trim();
  if (!species || species.length > 40) return c.json({ error: 'Pick a species.' }, 400);
  try {
    return c.json(await lookupSmogonSets(format, species));
  } catch (error) {
    if (error instanceof SmogonLookupError) return c.json({ error: error.message }, error.status);
    return c.json({ error: 'Smogon lookup failed.' }, 502);
  }
});

admin.post(
  '/summit/pool-drafts/gaps',
  bodyLimit({
    maxSize: 800_000,
    onError: (c) => c.json({ error: 'Pool draft request is too large.' }, 413),
  }),
  async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Expected a JSON draft.' }, 400);
    }
    const parsed = z.object({ source: z.string().min(1).max(200_000) }).safeParse(body);
    if (!parsed.success) return c.json({ error: 'Expected { source: string }.' }, 400);
    return c.json({ gaps: getPoolDraftGaps(parsed.data.source) });
  },
);

admin.get('/summit/pool-drafts', async (c) =>
  c.json({ drafts: await listPoolDrafts(c.get('db')) }),
);
admin.get('/summit/pool-drafts/:id', async (c) => {
  const id = z.string().uuid().safeParse(c.req.param('id'));
  if (!id.success) return c.json({ error: 'Invalid draft id.' }, 400);
  const draft = await getPoolDraft(c.get('db'), id.data);
  return draft ? c.json({ draft }) : c.json({ error: 'Draft not found.' }, 404);
});
admin.post(
  '/summit/pool-drafts',
  bodyLimit({
    maxSize: 800_000,
    onError: (c) => c.json({ error: 'Pool draft request is too large.' }, 413),
  }),
  async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Expected a JSON draft.' }, 400);
    }
    // Validate before entering the database transaction. Infrastructure errors remain server errors.
    try {
      checkPoolDraft(body);
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : 'Invalid pool draft.' }, 400);
    }
    return c.json({ draft: await savePoolDraft(c.get('db'), c.get('userId')!, body) }, 201);
  },
);
admin.post('/summit/pool-drafts/:id/submit', async (c) => {
  const id = z.string().uuid().safeParse(c.req.param('id'));
  if (!id.success) return c.json({ error: 'Invalid draft id.' }, 400);
  try {
    const draft = await submitPoolDraft(c.get('db'), c.get('userId')!, id.data);
    return draft ? c.json({ draft }) : c.json({ error: 'Draft not found.' }, 404);
  } catch (error) {
    if (error instanceof PoolDraftConflictError) return c.json({ error: error.message }, 409);
    throw error;
  }
});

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
  const beta = c.req.query('beta');
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0);
  const opts: {
    q?: string;
    role?: string;
    verified?: boolean;
    beta?: boolean;
    limit: number;
    offset: number;
  } = { limit, offset };
  if (q) opts.q = q;
  if (role) opts.role = role;
  if (verified !== undefined) opts.verified = verified === 'true';
  if (beta === 'true' || beta === '1') opts.beta = true;
  if (beta === 'false' || beta === '0') opts.beta = false;
  const data = await listUsers(c.get('db'), opts);
  return c.json(data);
});

admin.get('/users/:id', async (c) => {
  const detail = await getUserDetail(c.get('db'), c.req.param('id'));
  if (!detail) return c.json({ error: 'Not found' }, 404);
  const premium = await getEntitlement(c.get('db'), c.req.param('id'), c.env);
  return c.json({ ...detail, premium });
});

admin.post('/users/:id/premium/gift', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const rawDays = body.days;
  let days: number | null = null;
  if (rawDays !== undefined && rawDays !== null && rawDays !== '' && rawDays !== 'lifetime') {
    const n = Number(rawDays);
    if (!Number.isFinite(n) || n < 1 || n > 3650) {
      return c.json({ error: 'days must be 1–3650, or omit for lifetime' }, 400);
    }
    days = Math.floor(n);
  }
  try {
    const premium = await giftCompPremium(c.get('db'), actorId, c.req.param('id'), days, c.env);
    return c.json({ ok: true, premium });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gift failed';
    return c.json({ error: msg }, msg === 'User not found' ? 404 : 400);
  }
});

admin.post('/users/:id/premium/revoke', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const premium = await revokeCompPremium(c.get('db'), actorId, c.req.param('id'), c.env);
  return c.json({ ok: true, premium });
});

admin.patch('/users/:id/beta', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  if (typeof body.isBetaTester !== 'boolean') {
    return c.json({ error: 'isBetaTester must be a boolean' }, 400);
  }
  const result = await adminSetUserBeta(c.get('db'), actorId, c.req.param('id'), body.isBetaTester);
  if (!result.ok) return c.json({ error: result.error }, result.status as 404);
  return c.json({ ok: true, isBetaTester: result.isBetaTester });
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
  const { createAuth } = await import('../auth/auth.js');
  const auth = createAuth(c.env, c.get('db'), (p) => c.executionCtx.waitUntil(p));
  try {
    await auth.api.sendVerificationEmail({
      body: { email, callbackURL: `${webOrigin(c.env)}/auth/verify` },
    });
  } catch {
    return c.json({ error: 'Could not send verification email' }, 400);
  }
  await recordEmailEvent(c.get('db'), 'verify', email, 'sent');
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(c.get('db'), async (q) => {
      await writeAudit(q, actorId, 'user.resend_verification', 'user', c.req.param('id'), {
        status: 'sent',
      });
    });
  }
  return c.json({ ok: true, status: 'sent' });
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

admin.get('/product/events', async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 50), 1), 200);
  const opts: {
    limit: number;
    name?: string;
    visitorId?: string;
    userId?: string;
    includeStaff: boolean;
  } = {
    limit,
    includeStaff: c.req.query('staff') === '1',
  };
  const name = c.req.query('name');
  const visitorId = c.req.query('visitorId');
  const userId = c.req.query('userId');
  if (name) opts.name = name;
  if (visitorId) opts.visitorId = visitorId;
  if (userId) opts.userId = userId;
  return c.json(await listAnalyticsEvents(c.get('db'), opts));
});

admin.get('/product/acquisition', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 14), 1), 90);
  return c.json(await getAcquisitionBreakdown(c.get('db'), days));
});

admin.get('/product/funnels', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 14), 1), 90);
  return c.json(await getProductFunnels(c.get('db'), days));
});

admin.get('/product/timeseries', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 14), 1), 90);
  return c.json(await getProductTimeseries(c.get('db'), days));
});

admin.get('/product/retention', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 30), 7), 120);
  return c.json(await getRetentionCohorts(c.get('db'), days));
});

admin.get('/product/games', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 14), 1), 90);
  return c.json(await getGameEngagement(c.get('db'), days));
});

admin.get('/product/visitors', async (c) => {
  const q = c.req.query('q') ?? '';
  const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 40), 1), 100);
  return c.json(await searchVisitors(c.get('db'), q, limit));
});

admin.get('/product/visitors/:id', async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 200), 1), 1000);
  const data = await getVisitorTimeline(c.get('db'), c.req.param('id'), limit);
  if (!data) return c.json({ error: 'Not found' }, 404);
  return c.json(data);
});

admin.get('/product/plays/:playId/path', async (c) => {
  const data = await getPlayPath(c.get('db'), c.req.param('playId'));
  if (!data) return c.json({ error: 'Not found' }, 404);
  return c.json(data);
});

admin.get('/product/visitors/:id/export', async (c) => {
  const data = await exportVisitorData(c.get('db'), c.req.param('id'));
  if (!data) return c.json({ error: 'Not found' }, 404);
  return c.json(data);
});

admin.delete('/product/visitors/:id', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const id = c.req.param('id');
  await deleteVisitorData(c.get('db'), id);
  await withAdminDb(c.get('db'), async (q) => {
    await writeAudit(q, actorId, 'analytics.visitor.delete', 'visitor', id, {});
  });
  return c.json({ ok: true });
});

admin.get('/product/users/:id/export', async (c) => {
  return c.json(await exportUserAnalytics(c.get('db'), c.req.param('id')));
});

admin.delete('/product/users/:id', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const id = c.req.param('id');
  const result = await deleteUserAnalytics(c.get('db'), id);
  await withAdminDb(c.get('db'), async (q) => {
    await writeAudit(q, actorId, 'analytics.user.delete', 'user', id, result);
  });
  return c.json(result);
});

admin.post('/product/rollups', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const day = typeof body.day === 'string' ? body.day : undefined;
  return c.json(await recomputeDailyRollups(c.get('db'), day));
});

admin.post('/product/cleanup', async (c) => {
  if (!requireDeveloper(c)) return c.json({ error: 'Developer required' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const olderThanDays = Number(body.olderThanDays ?? 3650);
  const dryRun = body.dryRun !== false;
  const orphans = body.orphans === true;
  return c.json(await cleanupAnalytics(c.get('db'), { olderThanDays, dryRun, orphans }));
});

admin.get('/product/digest', async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 7), 1), 90);
  return c.json(await buildAnalyticsDigest(c.get('db'), days));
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
  if (!requireDeveloper(c))
    return c.json({ error: 'Developer required', code: 'DEVELOPER_REQUIRED' }, 403);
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
  if (!requireDeveloper(c))
    return c.json({ error: 'Developer required', code: 'DEVELOPER_REQUIRED' }, 403);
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

admin.get('/devtools/health', (c) => {
  return c.json({ checks: listHealthCatalog() });
});

admin.post('/devtools/health', async (c) => {
  if (!requireDeveloper(c)) {
    return c.json({ error: 'Developer required', code: 'DEVELOPER_REQUIRED' }, 403);
  }
  const body = await c.req.json().catch(() => ({}));
  const parsed = healthRunRequestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);
  const report = await runHealthChecks(c.get('db'), c.env, parsed.data.ids);
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(c.get('db'), async (q) => {
      await writeAudit(q, actorId, 'devtools.health.run', 'diagnostics', undefined, {
        summary: report.summary,
        ids: report.results.map((r) => r.id),
        ranAt: report.ranAt,
      });
    });
  }
  return c.json(report);
});

admin.post('/devtools/tests/rls', async (c) => {
  if (!requireDeveloper(c)) return c.json({ error: 'Developer required' }, 403);
  // Worker cannot spawn vitest; live catalog probe (allowed in all envs).
  const probe = await runNeonRlsProbe(c.get('db'), c.env);
  const actorId = c.get('userId');
  if (actorId) {
    await withAdminDb(c.get('db'), async (q) => {
      await writeAudit(q, actorId, 'devtools.tests.rls', 'diagnostics', undefined, {
        passed: probe.passed,
        checks: probe.checks,
      });
    });
  }
  return c.json(probe);
});

/** Assignable roles for the current actor (UI helper). */
admin.get('/roles/assignable', (c) => {
  const actor = parseRole(c.get('role'));
  const assignable = (['user', 'admin', 'developer'] as const).filter((r) =>
    canAssignRole(actor, r),
  );
  return c.json({ assignable });
});

admin.get('/users/:id/gdpr', async (c) => {
  const data = await exportIdentityBundle(c.get('db'), c.req.param('id'));
  if (!data.user) return c.json({ error: 'Not found' }, 404);
  return c.json(data);
});

admin.delete('/users/:id/gdpr', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const id = c.req.param('id');
  await hardPurgeUser(c.get('db'), id, c.env);
  await withAdminDb(c.get('db'), async (q) => {
    await writeAudit(q, actorId, 'user.gdpr.purge', 'user', id, {});
  });
  return c.json({ ok: true });
});

admin.get('/leaderboard/:userId', async (c) => {
  const profile = await getLeaderboardProfile(c.get('db'), c.req.param('userId'));
  return c.json(profile);
});

admin.post('/leaderboard/:userId/hide', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const hidden = body.hidden !== false;
  const userId = c.req.param('userId');
  await adminHideLeaderboardUser(c.get('db'), userId, hidden);
  await withAdminDb(c.get('db'), async (q) => {
    await writeAudit(q, actorId, 'leaderboard.hide', 'user', userId, { hidden });
  });
  return c.json({ ok: true, hidden });
});

admin.post('/leaderboard/battle/:game/:date/:userId/hide', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const date = c.req.param('date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: 'Invalid date' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const hidden = body.hidden !== false;
  const difficulty = typeof body.difficulty === 'string' ? body.difficulty : 'medium';
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Invalid difficulty' }, 400);
  }
  const result = await adminHideBattleEntry(
    c.get('db'),
    {
      actorId,
      gameId: c.req.param('game'),
      date,
      userId: c.req.param('userId'),
      hidden,
      difficulty,
    },
    async (q, actor, action, targetType, targetId, meta) => {
      await writeAudit(q, actor, action, targetType, targetId, meta);
    },
  );
  return c.json({ ok: true, hidden, ...result });
});

admin.post('/leaderboard/:userId/opt-out', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const userId = c.req.param('userId');
  await adminForceOptOut(c.get('db'), userId);
  await withAdminDb(c.get('db'), async (q) => {
    await writeAudit(q, actorId, 'leaderboard.force_opt_out', 'user', userId, {});
  });
  return c.json({ ok: true });
});

admin.get('/contact/notify-emails', async (c) => {
  return c.json(await listNotifyEmails(c.get('db')));
});

admin.put('/contact/notify-emails', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const parsed = contactNotifyEmailsPutSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid notify email lists' }, 400);
  const lists = await replaceNotifyEmails(c.get('db'), actorId, parsed.data);
  return c.json({ ok: true as const, ...lists });
});

admin.get('/contact', async (c) => {
  const kindRaw = c.req.query('kind');
  const statusRaw = c.req.query('status');
  const kind = kindRaw ? contactKindSchema.safeParse(kindRaw) : null;
  const status = statusRaw ? contactStatusSchema.safeParse(statusRaw) : null;
  if (kindRaw && !kind?.success) return c.json({ error: 'Invalid kind' }, 400);
  if (statusRaw && !status?.success) return c.json({ error: 'Invalid status' }, 400);
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0);
  const opts: {
    kind?: ContactKind;
    status?: ContactStatus;
    q?: string;
    limit: number;
    offset: number;
  } = { limit, offset };
  if (kind?.success) opts.kind = kind.data;
  if (status?.success) opts.status = status.data;
  const q = c.req.query('q');
  if (q) opts.q = q;
  return c.json(await listContactSubmissions(c.get('db'), opts));
});

admin.get('/contact/:id', async (c) => {
  const row = await getContactSubmission(c.get('db'), c.req.param('id'));
  if (!row) return c.json({ error: 'Not found' }, 404);
  return c.json({ submission: row });
});

admin.patch('/contact/:id', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const parsed = contactStatusSchema.safeParse(body.status);
  if (!parsed.success) return c.json({ error: 'Invalid status' }, 400);
  const row = await updateContactStatus(c.get('db'), actorId, c.req.param('id'), parsed.data);
  if (!row) return c.json({ error: 'Not found' }, 404);
  return c.json({ ok: true as const, submission: row });
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DIFFS = new Set(['easy', 'medium', 'hard']);

admin.get('/glyph/calendar', async (c) => {
  const gameId = c.req.query('game') || 'glyph';
  const difficulty = c.req.query('difficulty') || 'easy';
  if (!isGlyphGameId(gameId) || !DIFFS.has(difficulty)) {
    return c.json({ error: 'Invalid game or difficulty' }, 400);
  }
  const range = defaultGlyphCalendarRange();
  const from = c.req.query('from') || range.from;
  const to = c.req.query('to') || range.to;
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to) || from > to) {
    return c.json({ error: 'Invalid date range' }, 400);
  }
  const data = await listGlyphCalendar(c.get('db'), gameId, difficulty, from, to);
  return c.json({ ok: true as const, games: GLYPH_GAME_IDS, ...data });
});

admin.put('/glyph/daily', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = (await c.req.json().catch(() => ({}))) as {
    gameId?: string;
    date?: string;
    difficulty?: string;
    answers?: string[];
    note?: string | null;
    allowValidityOnly?: boolean;
  };
  if (!body.gameId || !isGlyphGameId(body.gameId) || !body.date || !ISO_DATE.test(body.date)) {
    return c.json({ error: 'Invalid game or date' }, 400);
  }
  if (!body.difficulty || !DIFFS.has(body.difficulty) || !Array.isArray(body.answers)) {
    return c.json({ error: 'Invalid difficulty or answers' }, 400);
  }
  try {
    const result = await upsertGlyphOverride(c.get('db'), actorId, {
      gameId: body.gameId,
      date: body.date,
      difficulty: body.difficulty,
      answers: body.answers,
      note: body.note ?? null,
      allowValidityOnly: Boolean(body.allowValidityOnly),
    });
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Override failed';
    const code = (err as { code?: string }).code;
    const status =
      code === 'unknown' ||
      code === 'not-answer' ||
      code === 'count' ||
      code === 'unique' ||
      code === 'shape'
        ? 400
        : 500;
    return c.json({ error: message, code }, status);
  }
});

admin.delete('/glyph/daily', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const gameId = c.req.query('game') || '';
  const date = c.req.query('date') || '';
  const difficulty = c.req.query('difficulty') || '';
  if (!isGlyphGameId(gameId) || !ISO_DATE.test(date) || !DIFFS.has(difficulty)) {
    return c.json({ error: 'Invalid game, date, or difficulty' }, 400);
  }
  await clearGlyphOverride(c.get('db'), actorId, gameId, date, difficulty);
  return c.json({ ok: true as const });
});

const utcToday = () => new Date().toISOString().slice(0, 10);

/** `/admin/summit`: the next 30 days (balance, simulated win rate, overrides). */
admin.get('/summit/calendar', async (c) => {
  const gameId = c.req.query('game') || 'summit';
  if (!isSummitChallengeId(gameId)) return c.json({ error: 'Invalid game' }, 400);
  const today = utcToday();
  const range = defaultSummitRange(today);
  const from = c.req.query('from') || range.from;
  const to = c.req.query('to') || range.to;
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to) || from > to || to > addDaysIso(from, 60)) {
    return c.json({ error: 'Invalid date range (at most 61 days)' }, 400);
  }
  try {
    return c.json({
      ok: true as const,
      ...(await listSummitCalendar(c.get('db'), gameId, from, to, today)),
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Calendar failed' }, 400);
  }
});

admin.put('/summit/daily', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = (await c.req.json().catch(() => ({}))) as {
    gameId?: string;
    date?: string;
    attempt?: number;
    encoded?: string;
    note?: string | null;
  };
  if (
    !body.gameId ||
    !isSummitChallengeId(body.gameId) ||
    !body.date ||
    !ISO_DATE.test(body.date)
  ) {
    return c.json({ error: 'Invalid game or date' }, 400);
  }
  try {
    const result = await upsertSummitOverride(c.get('db'), actorId, {
      gameId: body.gameId,
      date: body.date,
      today: utcToday(),
      ...(typeof body.attempt === 'number' ? { attempt: body.attempt } : {}),
      ...(typeof body.encoded === 'string' ? { encoded: body.encoded } : {}),
      note: typeof body.note === 'string' ? body.note.slice(0, 500) : null,
    });
    return c.json(result);
  } catch (err) {
    if (err instanceof SummitOverrideError)
      return c.json({ error: err.message, code: err.code }, 400);
    throw err;
  }
});

admin.delete('/summit/daily', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const gameId = c.req.query('game') || '';
  const date = c.req.query('date') || '';
  if (!isSummitChallengeId(gameId) || !ISO_DATE.test(date)) {
    return c.json({ error: 'Invalid game or date' }, 400);
  }
  try {
    return c.json(await clearSummitOverride(c.get('db'), actorId, gameId, date, utcToday()));
  } catch (err) {
    if (err instanceof SummitOverrideError)
      return c.json({ error: err.message, code: err.code }, 400);
    throw err;
  }
});

/** Server verification (D10): mismatches and engine errors for moderation. */
admin.get('/summit/verify', async (c) => {
  return c.json({ ok: true as const, issues: await listVerifyIssues(c.get('db')) });
});

/** Run verification now for one closed day (needs the verify engine deployed). */
admin.post('/summit/verify', async (c) => {
  const actorId = c.get('userId');
  if (!actorId) return c.json({ error: 'Unauthorized' }, 401);
  const body = (await c.req.json().catch(() => ({}))) as { date?: string; limit?: number };
  const today = new Date().toISOString().slice(0, 10);
  if (!body.date || !ISO_DATE.test(body.date) || body.date >= today) {
    return c.json({ error: 'Pick a closed day (before today, UTC)' }, 400);
  }
  const engine = await loadVerifyEngine();
  if (!engine) return c.json({ error: 'The verify engine is not deployed' }, 503);
  const summary = await verifyRankedBattles(c.get('db'), engine, {
    before: today,
    date: body.date,
    limit: Math.min(Math.max(Number(body.limit ?? 50) || 50, 1), 200),
  });
  await withAdminDb(c.get('db'), (q) =>
    writeAudit(q, actorId, 'summit.verify.run', 'summit_daily', body.date!, { ...summary }),
  );
  return c.json({ ok: true as const, ...summary });
});

/** Moderation: a day's battle leaderboard, hidden entries included. */
admin.get('/summit/leaderboard', async (c) => {
  const gameId = c.req.query('game') || 'summit';
  const date = c.req.query('date') || '';
  const difficulty = c.req.query('difficulty') || 'medium';
  if (!isSummitChallengeId(gameId) || !ISO_DATE.test(date) || !DIFFS.has(difficulty)) {
    return c.json({ error: 'Invalid game, date or difficulty' }, 400);
  }
  return c.json({
    ok: true as const,
    entries: await listSummitBattleEntries(c.get('db'), gameId, date, difficulty),
  });
});

function addDaysIso(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export { admin as adminRoutes };
