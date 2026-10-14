import type { Pool } from '@neondatabase/serverless';
import {
  battleBadges,
  beatEveryTrainer,
  isBadgeId,
  streakBadges,
  type BadgeId,
  type BadgeResult,
} from '@encore/game-summit';
import type { SummitBadges } from '@encore/shared';
import { withRls, type QueryFn } from '../db/client.js';

/** Insert badges for the current user (RLS: own rows only); already earned is a no-op. */
async function award(
  q: QueryFn,
  userId: string,
  gameId: string,
  playId: string | null,
  ids: readonly BadgeId[],
): Promise<void> {
  for (const id of ids) {
    await q(
      `INSERT INTO user_badges (user_id, badge_id, game_id, play_id)
       VALUES ($1::uuid, $2, $3, $4::uuid)
       ON CONFLICT (user_id, badge_id) DO NOTHING`,
      [userId, id, gameId, playId],
    );
  }
}

async function wonChallenges(q: QueryFn, userId: string): Promise<string[]> {
  const { rows } = await q(
    `SELECT DISTINCT game_id FROM battle_results
     WHERE user_id = $1::uuid AND outcome = 'won' AND mode <> 'practice'`,
    [userId],
  );
  return rows.map((r) => String(r.game_id));
}

/**
 * After a verified official result is stored (`publishBattleResult`): the
 * battle's own badges, plus Beat them all once every trainer has fallen.
 */
export async function awardBattleBadges(
  q: QueryFn,
  input: { userId: string; gameId: string; playId: string; result: BadgeResult },
): Promise<void> {
  const ids = battleBadges(input.result);
  if (ids.length && beatEveryTrainer(await wonChallenges(q, input.userId))) {
    ids.push('every-trainer');
  }
  await award(q, input.userId, input.gameId, input.playId, ids);
}

/** After a daily streak update for a Summit win. */
export async function awardStreakBadges(
  q: QueryFn,
  input: { userId: string; gameId: string; playId: string; currentStreak: number },
): Promise<void> {
  await award(q, input.userId, input.gameId, input.playId, streakBadges(input.currentStreak));
}

/**
 * `GET /v1/summit/badges`: re-derives anything missing from the player's own
 * official results and streaks (claimed guest results, older battles), then
 * lists the badges. `no-switch` is only awarded at publish time, because
 * stored results do not keep the voluntary switch count.
 */
export async function syncSummitBadges(
  pool: Pool,
  sessionId: string,
  userId: string,
): Promise<SummitBadges> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: wins } = await q(
      `SELECT play_id::text AS play_id, game_id, outcome, forfeited, mons_left, hp_permille, turns,
              cardinality(team_set_ids) AS team
       FROM battle_results
       WHERE user_id = $1::uuid AND outcome = 'won' AND mode <> 'practice'
       ORDER BY completed_at ASC`,
      [userId],
    );
    for (const row of wins) {
      await award(
        q,
        userId,
        String(row.game_id),
        String(row.play_id),
        battleBadges({
          outcome: 'won',
          forfeited: Boolean(row.forfeited),
          left: Number(row.mons_left),
          hpPermille: Number(row.hp_permille),
          turns: Number(row.turns),
          teamSize: Number(row.team) || 6,
        }),
      );
    }
    const won = [...new Set(wins.map((r) => String(r.game_id)))];
    if (won.length && beatEveryTrainer(won)) {
      await award(q, userId, won[won.length - 1]!, null, ['every-trainer']);
    }
    const { rows: streaks } = await q(
      `SELECT game_id, max_streak FROM streaks
       WHERE user_id = $1::uuid AND (game_id = 'summit' OR game_id LIKE 'summit-%')
       ORDER BY max_streak DESC LIMIT 1`,
      [userId],
    );
    if (streaks[0]) {
      await award(
        q,
        userId,
        String(streaks[0].game_id),
        null,
        streakBadges(Number(streaks[0].max_streak)),
      );
    }
    const { rows } = await q(
      `SELECT badge_id, game_id, earned_at FROM user_badges WHERE user_id = $1::uuid
       ORDER BY earned_at ASC`,
      [userId],
    );
    return {
      badges: rows
        .filter((r) => isBadgeId(String(r.badge_id)))
        .map((r) => ({
          id: String(r.badge_id),
          gameId: String(r.game_id),
          earnedAt: new Date(String(r.earned_at)).toISOString(),
        })),
    };
  });
}
