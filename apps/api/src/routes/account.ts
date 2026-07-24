import { Hono } from 'hono';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import { requireDb, requireSession } from '../middleware/session.js';
import { rateLimitAuth, rateLimitProgress } from '../middleware/rate-limit.js';
import { createAuth, assertPasswordAllowed } from '../auth/auth.js';
import {
  cancelAccountDeletion,
  exportIdentityBundle,
  isUserSoftDeleted,
  listUserSessions,
  requestAccountDeletion,
  revokeAllUserSessions,
  revokeUserSession,
  updateDisplayName,
} from '../services/account.js';
import { getLeaderboardProfile, upsertLeaderboardProfile } from '../services/leaderboard.js';
import {
  deletePlayState,
  getProgressSnapshot,
  resetCatalogueProgress,
  syncProgress,
  upsertCatalogueProgress,
  upsertPlayState,
} from '../services/progress.js';
import {
  catalogueProgressEntrySchema,
  playStateRecordSchema,
} from '@encore/shared';

type AccountEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const account = new Hono<AccountEnv>();

account.use('*', requireDb, requireSession);
account.use('*', async (c, next) => {
  // Progress sync must not share the tight auth 10/min bucket (play uploads).
  if (c.req.path.includes('/progress')) {
    return rateLimitProgress(c, next);
  }
  return rateLimitAuth(c, next);
});

account.get('/me', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  if (await isUserSoftDeleted(c.get('db'), userId)) {
    return c.json({ error: 'Account pending deletion', code: 'ACCOUNT_DELETED' }, 403);
  }
  const auth = createAuth(c.env, c.get('db'));
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: 'Sign in required' }, 401);
  return c.json({
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name ?? '',
      emailVerified: Boolean(session.user.emailVerified),
    },
  });
});

account.patch('/profile', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name ?? '').trim();
  if (!name) return c.json({ error: 'Name required' }, 400);
  await updateDisplayName(c.get('db'), userId, name);
  return c.json({ ok: true });
});

account.post('/password', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword ?? '');
  const newPassword = String(body.newPassword ?? '');
  const policy = await assertPasswordAllowed(newPassword);
  if (!policy.ok) return c.json({ error: policy.error }, 400);
  const auth = createAuth(c.env, c.get('db'), (p) => c.executionCtx.waitUntil(p));
  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: c.req.raw.headers,
    });
    return c.json({ ok: true });
  } catch {
    return c.json({ error: 'Could not change password' }, 400);
  }
});

account.post('/email-change', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const newEmail = String(body.newEmail ?? '')
    .trim()
    .toLowerCase();
  if (!newEmail.includes('@')) return c.json({ error: 'Valid email required' }, 400);
  const auth = createAuth(c.env, c.get('db'), (p) => c.executionCtx.waitUntil(p));
  try {
    await auth.api.changeEmail({
      body: { newEmail },
      headers: c.req.raw.headers,
    });
    return c.json({ ok: true });
  } catch {
    return c.json({ error: 'Could not start email change' }, 400);
  }
});

account.get('/sessions', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  return c.json({ sessions: await listUserSessions(c.get('db'), userId) });
});

account.delete('/sessions/:id', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const ok = await revokeUserSession(c.get('db'), userId, c.req.param('id'));
  if (!ok) return c.json({ error: 'Not found' }, 404);
  return c.json({ ok: true });
});

account.post('/sessions/revoke-all', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const n = await revokeAllUserSessions(c.get('db'), userId);
  return c.json({ ok: true, revoked: n });
});

account.get('/export', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  return c.json(await exportIdentityBundle(c.get('db'), userId));
});

account.post('/delete', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const result = await requestAccountDeletion(c.get('db'), userId);
  await revokeAllUserSessions(c.get('db'), userId);
  return c.json({ ok: true, ...result });
});

account.post('/delete/cancel', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  await cancelAccountDeletion(c.get('db'), userId);
  return c.json({ ok: true });
});

account.get('/leaderboard', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  return c.json(await getLeaderboardProfile(c.get('db'), userId));
});

account.patch('/leaderboard', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const patch: { displayName?: string; optIn?: boolean } = {};
  if (typeof body.displayName === 'string') patch.displayName = body.displayName;
  if (typeof body.optIn === 'boolean') patch.optIn = body.optIn;
  try {
    const profile = await upsertLeaderboardProfile(c.get('db'), c.get('sessionId'), userId, patch);
    return c.json(profile);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Update failed' }, 400);
  }
});

account.get('/progress', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  return c.json(await getProgressSnapshot(c.get('db'), userId));
});

account.put('/progress/catalogue', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const parsed = catalogueProgressEntrySchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid catalogue progress' }, 400);
  const result = await upsertCatalogueProgress(
    c.get('db'),
    userId,
    parsed.data.gameId,
    parsed.data.catalogVersion,
    parsed.data.progress,
  );
  return c.json({ ok: true, ...result });
});

account.put('/progress/play-state', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const parsed = playStateRecordSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid play state' }, 400);
  try {
    const result = await upsertPlayState(
      c.get('db'),
      userId,
      parsed.data.storageKey,
      parsed.data.payload,
      parsed.data.progressScore,
      parsed.data.updatedAt,
    );
    return c.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Update failed';
    return c.json({ error: msg }, msg.includes('too large') ? 413 : 400);
  }
});

account.delete('/progress/play-state', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const storageKey = c.req.query('storageKey')?.trim();
  if (!storageKey || storageKey.length > 512) {
    return c.json({ error: 'storageKey required' }, 400);
  }
  const deleted = await deletePlayState(c.get('db'), userId, storageKey);
  return c.json({ ok: true, deleted });
});

account.post('/progress/sync', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = (await c.req.json().catch(() => ({}))) as {
    catalogue?: unknown;
    playStates?: unknown;
  };
  const catalogueRaw = Array.isArray(body.catalogue) ? body.catalogue : [];
  const playRaw = Array.isArray(body.playStates) ? body.playStates : [];

  const catalogue = [];
  for (const entry of catalogueRaw) {
    const parsed = catalogueProgressEntrySchema.safeParse(entry);
    if (parsed.success) catalogue.push(parsed.data);
  }

  let skippedPlayStates = 0;
  const playStates = [];
  for (const ps of playRaw) {
    const parsed = playStateRecordSchema.safeParse(ps);
    if (parsed.success) playStates.push(parsed.data);
    else skippedPlayStates += 1;
  }

  if (
    catalogue.length === 0 &&
    playStates.length === 0 &&
    (catalogueRaw.length > 0 || playRaw.length > 0)
  ) {
    return c.json({ error: 'Invalid sync payload' }, 400);
  }

  try {
    const snapshot = await syncProgress(c.get('db'), userId, { catalogue, playStates });
    return c.json({ ok: true, skippedPlayStates, ...snapshot });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Sync failed';
    return c.json({ error: msg }, msg.includes('too large') ? 413 : 400);
  }
});

account.delete('/progress/catalogue', async (c) => {
  if (!accountsEnabled(c.env)) return c.json({ error: 'Accounts disabled' }, 403);
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const deleted = await resetCatalogueProgress(c.get('db'), userId);
  return c.json({ ok: true, deleted });
});

export { account as accountRoutes };
