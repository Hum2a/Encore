import { Hono } from 'hono';
import type { Pool } from '@neondatabase/serverless';
import { summitBadgesSchema, summitDayStatsSchema, summitReplaySchema } from '@encore/shared';
import type { ApiEnv, SessionVariables } from '../env.js';
import { rateLimitPlays } from '../middleware/rate-limit.js';
import { requireDb, requireSession } from '../middleware/session.js';
import { isSummitChallengeId } from '../services/puzzles.js';
import { syncSummitBadges } from '../services/summit-badges.js';
import { getSummitDayStats, getSummitReplay } from '../services/summit-stats.js';

type SummitEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIERS = new Set(['easy', 'medium', 'hard']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Summit day stats and replays (section 10.4); rate limited like `/v1/plays`. */
const summit = new Hono<SummitEnv>();
summit.use('*', requireDb, requireSession, rateLimitPlays);

/** Signed-in badges: syncs anything missing from the player's own results, then lists them. */
summit.get('/badges', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ badges: [] });
  const badges = await syncSummitBadges(c.get('db'), c.get('sessionId'), userId);
  return c.json(summitBadgesSchema.parse(badges));
});

summit.get('/:game/stats/:date', async (c) => {
  const gameId = c.req.param('game');
  const date = c.req.param('date');
  const difficulty = c.req.query('difficulty') ?? 'medium';
  if (!isSummitChallengeId(gameId) || !ISO_DATE.test(date) || !TIERS.has(difficulty)) {
    return c.json({ error: 'Invalid request' }, 400);
  }
  const stats = await getSummitDayStats(
    c.get('db'),
    c.get('sessionId'),
    c.get('userId'),
    gameId,
    date,
    todayIso(),
    difficulty,
  );
  return c.json(summitDayStatsSchema.parse(stats));
});

summit.get('/:game/replay/:playId', async (c) => {
  const gameId = c.req.param('game');
  const playId = c.req.param('playId');
  if (!isSummitChallengeId(gameId) || !UUID.test(playId)) {
    return c.json({ error: 'Invalid request' }, 400);
  }
  const replay = await getSummitReplay(c.get('db'), gameId, playId, todayIso());
  if (!replay) return c.json({ error: 'Replay not available' }, 404);
  return c.json(summitReplaySchema.parse(replay));
});

export { summit as summitRoutes };
