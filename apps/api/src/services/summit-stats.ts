import type { Pool } from '@neondatabase/serverless';
import { SUMMIT_SCORE_BUCKETS, type SummitDayStats, type SummitReplay } from '@encore/shared';
import { withAdminDb, withRls, type QueryFn } from '../db/client.js';

/** The 50-point bucket a 0-1000 score falls in (1000 has its own bucket). */
export function scoreBucket(score: number): number {
  return Math.min(Math.floor(Math.max(0, score) / 50), SUMMIT_SCORE_BUCKETS - 1);
}

/**
 * Share of official battles that scored below `score` (0-100), from the day's
 * 50-point buckets: everything in lower buckets plus half of the caller's own
 * bucket (excluding the caller). Good enough for "Top N%"; exact ranks come
 * from the leaderboard.
 */
export function percentileFromBuckets(buckets: readonly number[], score: number): number {
  const total = buckets.reduce((sum, n) => sum + n, 0);
  if (total <= 1) return 100;
  const own = scoreBucket(score);
  const below = buckets.slice(0, own).reduce((sum, n) => sum + n, 0);
  const tied = Math.max(0, (buckets[own] ?? 0) - 1);
  const value = ((below + tied / 2) / (total - 1)) * 100;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

function normalizeBuckets(value: unknown): number[] {
  const raw = Array.isArray(value) ? value : [];
  return Array.from({ length: SUMMIT_SCORE_BUCKETS }, (_, i) => {
    const n = Number(raw[i] ?? 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  });
}

function normalizeHistogram(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [key, n] of Object.entries(value as Record<string, unknown>)) {
    const count = Number(n);
    if (Number.isFinite(count) && count > 0) out[key] = Math.floor(count);
  }
  return out;
}

/** Mean final turn to one decimal place, or null with no plays. */
export function averageTurns(turnsTotal: unknown, plays: number): number | null {
  const total = Number(turnsTotal ?? 0);
  if (plays <= 0 || !Number.isFinite(total) || total < 0) return null;
  return Math.round((total / plays) * 10) / 10;
}

async function viewerResult(q: QueryFn, gameId: string, date: string, difficulty: string) {
  // RLS limits battle_results to the caller's own session or account.
  const { rows } = await q(
    `SELECT score, outcome FROM battle_results
     WHERE game_id = $1 AND date = $2::date AND mode = 'daily' AND difficulty = $3
     ORDER BY completed_at ASC LIMIT 1`,
    [gameId, date, difficulty],
  );
  return rows[0] ? { score: Number(rows[0].score), outcome: String(rows[0].outcome) } : null;
}

async function viewerRank(
  q: QueryFn,
  gameId: string,
  date: string,
  difficulty: string,
  userId: string | null,
) {
  if (!userId) return null;
  const { rows } = await q(
    `WITH ranked AS (
       SELECT d.user_id,
              ROW_NUMBER() OVER (ORDER BY d.score DESC, d.turns ASC, d.completed_at ASC) AS rank
       FROM leaderboard_battle_daily d
       JOIN leaderboard_profiles p ON p.user_id = d.user_id
       WHERE d.game_id = $1 AND d.date = $2::date AND d.difficulty = $3 AND d.hidden = false
         AND p.opt_in = true AND p.hidden = false
     )
     SELECT rank FROM ranked WHERE user_id = $4::uuid`,
    [gameId, date, difficulty, userId],
  );
  return rows[0] ? Number(rows[0].rank) : null;
}

/**
 * `GET /v1/summit/:game/stats/:date`. Today's figures stay hidden until the
 * caller has finished today's official battle (no scouting from the
 * distribution); closed days are open to everyone.
 */
export async function getSummitDayStats(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
  date: string,
  today: string,
  /** Each difficulty tier has its own stats (0019). */
  difficulty = 'medium',
): Promise<SummitDayStats> {
  return withRls(pool, sessionId, userId, async (q) => {
    const closed = date < today;
    const viewer = await viewerResult(q, gameId, date, difficulty);
    const empty = Array.from({ length: SUMMIT_SCORE_BUCKETS }, () => 0);
    if (!closed && !viewer) {
      return {
        gameId,
        date,
        available: false,
        closed,
        plays: 0,
        wins: 0,
        scoreBuckets: empty,
        leadHistogram: {},
        leadWins: {},
        avgTurns: null,
        viewer: null,
      };
    }
    const { rows } = await q(
      `SELECT plays, wins, score_buckets, lead_histogram, lead_wins, turns_total
       FROM battle_daily_stats
       WHERE game_id = $1 AND date = $2::date AND difficulty = $3`,
      [gameId, date, difficulty],
    );
    const stats = rows[0];
    const scoreBuckets = stats ? normalizeBuckets(stats.score_buckets) : empty;
    const plays = stats ? Number(stats.plays) : 0;
    return {
      gameId,
      date,
      available: true,
      closed,
      plays,
      wins: stats ? Number(stats.wins) : 0,
      scoreBuckets,
      leadHistogram: stats ? normalizeHistogram(stats.lead_histogram) : {},
      leadWins: stats ? normalizeHistogram(stats.lead_wins) : {},
      avgTurns: averageTurns(stats?.turns_total, plays),
      viewer: viewer
        ? {
            score: viewer.score,
            outcome: viewer.outcome as 'won' | 'lost' | 'draw',
            percentile: percentileFromBuckets(scoreBuckets, viewer.score),
            rank: await viewerRank(q, gameId, date, difficulty, userId),
          }
        : null,
    };
  });
}

/**
 * `GET /v1/summit/:game/replay/:playId`: a ranked, visible entry from a
 * closed day. Reads another player's journal, so it uses the owner pool with
 * the visibility rules written into the query.
 */
export async function getSummitReplay(
  pool: Pool,
  gameId: string,
  playId: string,
  today: string,
): Promise<SummitReplay | null> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT d.play_id, d.game_id, d.date::text AS date, d.score, d.turns, d.mons_left,
              d.outcome, p.display_name, r.journal
       FROM leaderboard_battle_daily d
       JOIN leaderboard_profiles p ON p.user_id = d.user_id
       JOIN battle_results r ON r.play_id = d.play_id
       WHERE d.play_id = $1::uuid AND d.game_id = $2
         AND d.hidden = false AND p.opt_in = true AND p.hidden = false
         AND d.date < $3::date
       LIMIT 1`,
      [playId, gameId, today],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      playId: String(row.play_id),
      gameId: String(row.game_id),
      date: String(row.date).slice(0, 10),
      displayName: String(row.display_name),
      outcome: String(row.outcome) as 'won' | 'lost' | 'draw',
      score: Number(row.score),
      turns: Number(row.turns),
      left: Number(row.mons_left),
      journal: row.journal,
    };
  });
}
