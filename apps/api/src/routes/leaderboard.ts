import { Hono } from 'hono';
import type { Pool } from '@neondatabase/serverless';
import { difficultySchema, leaderboardBoardSchema, leaderboardScopeSchema } from '@encore/shared';
import type { ApiEnv, SessionVariables } from '../env.js';
import { requireDb, requireSession } from '../middleware/session.js';
import {
  acceptFriend,
  listFriends,
  listLeaderboard,
  removeFriend,
  requestFriend,
  searchLeaderboardUsers,
} from '../services/leaderboard.js';

type LbEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const leaderboard = new Hono<LbEnv>();

leaderboard.use('*', requireDb, requireSession);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

leaderboard.get('/:game', async (c) => {
  const gameId = c.req.param('game');
  const boardParsed = leaderboardBoardSchema.safeParse(c.req.query('board') ?? 'daily');
  const scopeParsed = leaderboardScopeSchema.safeParse(c.req.query('scope') ?? 'global');
  const diffParsed = difficultySchema.safeParse(c.req.query('difficulty') ?? 'easy');
  if (!boardParsed.success || !scopeParsed.success || !diffParsed.success) {
    return c.json({ error: 'Invalid query' }, 400);
  }
  const date = c.req.query('date') ?? todayIso();
  const streakMetric = c.req.query('streakMetric') === 'max' ? 'max' : 'current';
  const limit = Number(c.req.query('limit') ?? 50);
  const token = c.req.query('token') ?? undefined;
  const catalogVersion = c.req.query('catalogVersion') ?? undefined;
  const monthQuery = c.req.query('month');
  if (monthQuery !== undefined && !/^\d{4}-\d{2}$/.test(monthQuery)) {
    return c.json({ error: 'Invalid month' }, 400);
  }
  const month = boardParsed.data === 'battle_season' ? (monthQuery ?? date.slice(0, 7)) : undefined;

  try {
    const result = await listLeaderboard(c.get('db'), c.get('sessionId'), c.get('userId'), {
      gameId,
      board: boardParsed.data,
      difficulty: diffParsed.data,
      date,
      scope: scopeParsed.data,
      streakMetric,
      ...(token ? { token } : {}),
      ...(catalogVersion ? { catalogVersion } : {}),
      ...(month ? { month } : {}),
      limit,
    });
    return c.json({
      board: result.board,
      scope: scopeParsed.data,
      gameId,
      difficulty: diffParsed.data,
      date,
      ...(token ? { token } : {}),
      ...(catalogVersion ? { catalogVersion } : {}),
      ...(month ? { month } : {}),
      entries: result.entries,
      viewerRank: result.viewerRank,
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Leaderboard failed' }, 400);
  }
});

leaderboard.get('/:game/me', async (c) => {
  const gameId = c.req.param('game');
  const boardParsed = leaderboardBoardSchema.safeParse(c.req.query('board') ?? 'daily');
  const diffParsed = difficultySchema.safeParse(c.req.query('difficulty') ?? 'easy');
  if (!boardParsed.success || !diffParsed.success) return c.json({ error: 'Invalid query' }, 400);
  const date = c.req.query('date') ?? todayIso();
  const token = c.req.query('token') ?? undefined;
  const catalogVersion = c.req.query('catalogVersion') ?? undefined;
  const result = await listLeaderboard(c.get('db'), c.get('sessionId'), c.get('userId'), {
    gameId,
    board: boardParsed.data,
    difficulty: diffParsed.data,
    date,
    scope: 'global',
    ...(token ? { token } : {}),
    ...(catalogVersion ? { catalogVersion } : {}),
    limit: 100,
  });
  const self = result.entries.find((e) => e.isSelf) ?? null;
  return c.json({
    entry: self,
    viewerRank: result.viewerRank,
    board: result.board,
  });
});

const friends = new Hono<LbEnv>();
friends.use('*', requireDb, requireSession);

friends.get('/', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  return c.json({ friends: await listFriends(c.get('db'), c.get('sessionId'), userId) });
});

friends.get('/search', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const q = c.req.query('q') ?? '';
  return c.json({
    users: await searchLeaderboardUsers(c.get('db'), c.get('sessionId'), userId, q),
  });
});

friends.post('/request', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const targetUserId = String(body.userId ?? '');
  if (!targetUserId) return c.json({ error: 'userId required' }, 400);
  try {
    await requestFriend(c.get('db'), c.get('sessionId'), userId, targetUserId);
    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Request failed' }, 400);
  }
});

friends.post('/:id/accept', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  try {
    await acceptFriend(c.get('db'), c.get('sessionId'), userId, c.req.param('id'));
    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Accept failed' }, 400);
  }
});

friends.delete('/:id', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'Sign in required' }, 401);
  await removeFriend(c.get('db'), c.get('sessionId'), userId, c.req.param('id'));
  return c.json({ ok: true });
});

export { leaderboard as leaderboardRoutes, friends as friendsRoutes };
