import { verifyBattleSubmission, type BattleSubmission } from '@encore/game-summit';
import type { QueryFn } from '../db/client.js';
import { MIN_ELAPSED_MS } from './leaderboard.js';
import { isSummitChallengeId } from './puzzles.js';
import { awardBattleBadges } from './summit-badges.js';
import { summitOverrideEncoded } from './summit-dailies.js';

/** A Summit completion the server will not accept (maps to HTTP 400). */
export class BattleRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BattleRejected';
  }
}

export interface BattlePlayRow {
  id: string;
  session_id: string;
  game_id: string;
  mode: 'daily' | 'practice' | 'archive';
  date: string | null;
  /** The play's difficulty tier (boards, stats and verification are per tier). */
  difficulty: string;
}

export interface PublishBattleInput {
  play: BattlePlayRow;
  userId: string | null;
  /** `completed` for a win, `failed` for a loss, draw or give-up. */
  status: 'completed' | 'failed';
  battle: (BattleSubmission & { voluntarySwitches?: number | undefined }) | undefined;
  elapsedMs: number;
  /** Server "now" (tests pin it). */
  now?: Date;
}

export interface PublishBattleResult {
  score: number;
  /** A leaderboard row was written (first official daily, signed in, opted in). */
  ranked: boolean;
}

function isoDay(now: Date, deltaDays = 0): string {
  return new Date(now.getTime() + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

/** Plays rows store `date` as a DATE; drivers return a string or a Date. */
export function playDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

/** Whether a play row belongs to a Summit challenge (and so needs a battle payload). */
export function isSummitPlay(play: Record<string, unknown>): boolean {
  return isSummitChallengeId(String(play.game_id));
}

/**
 * Section 10.4: called from both `completePlay` (wins) and `failPlay` /
 * failed completions (losses, draws, give-ups) inside the same transaction.
 *
 * Verifies the battle (`verifyBattleSubmission`, which recomputes the score;
 * a client score is never read), stores it in `battle_results` for every
 * mode, counts official dailies into `battle_daily_stats`, and ranks only the
 * first official daily of a signed-in, opted-in player whose play took at
 * least `MIN_ELAPSED_MS`, dated within a day of server time.
 */
export async function publishBattleResult(
  q: QueryFn,
  input: PublishBattleInput,
): Promise<PublishBattleResult> {
  const { play, userId } = input;
  if (!input.battle) throw new BattleRejected('battle result required for Summit');

  const officialEncoded =
    play.mode !== 'practice' && play.date
      ? await summitOverrideEncoded(q, play.game_id, play.date)
      : null;

  const verified = verifyBattleSubmission({
    gameId: play.game_id,
    mode: play.mode,
    date: play.date,
    difficulty: play.difficulty,
    submission: input.battle,
    officialEncoded,
  });
  if (!verified.ok) throw new BattleRejected(verified.error);
  const b = verified.battle;
  if ((b.outcome === 'won') !== (input.status === 'completed')) {
    throw new BattleRejected('status does not match the battle outcome');
  }

  const { rows: inserted } = await q(
    `INSERT INTO battle_results (play_id, session_id, user_id, game_id, challenge_version, date,
       mode, outcome, forfeited, mons_left, hp_permille, turns, red_kos, score, score_v,
       lead_set_id, team_set_ids, journal, engine_version, coached, difficulty)
     VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
       $17::text[], $18::jsonb, $19, $20, $21)
     ON CONFLICT (play_id) DO NOTHING
     RETURNING play_id`,
    [
      play.id,
      play.session_id,
      userId,
      play.game_id,
      b.challengeVersion,
      play.date,
      play.mode,
      b.outcome,
      b.forfeited,
      b.left,
      b.hpPermille,
      b.turns,
      b.redKos,
      b.score,
      b.scoreV,
      b.leadSetId,
      b.teamSetIds,
      JSON.stringify(b.journal),
      b.engineVersion,
      b.coached,
      play.difficulty,
    ],
  );
  // Already published (a retried request): first completion is final.
  if (!inserted[0]) return { score: b.score, ranked: false };

  // Badges come from official results only (practice can be rerolled).
  if (userId && play.mode !== 'practice') {
    await awardBattleBadges(q, {
      userId,
      gameId: play.game_id,
      playId: play.id,
      result: {
        outcome: b.outcome,
        forfeited: b.forfeited,
        left: b.left,
        hpPermille: b.hpPermille,
        turns: b.turns,
        teamSize: b.teamSetIds.length,
        ...(typeof input.battle.voluntarySwitches === 'number'
          ? { switches: input.battle.voluntarySwitches }
          : {}),
      },
    });
  }

  if (play.mode !== 'daily' || !play.date) return { score: b.score, ranked: false };
  await q(`SELECT record_battle_daily_stats($1)`, [play.id]);

  const now = input.now ?? new Date();
  const plausibleDay = play.date >= isoDay(now, -1) && play.date <= isoDay(now, 1);
  if (!userId || input.elapsedMs < MIN_ELAPSED_MS || !plausibleDay) {
    return { score: b.score, ranked: false };
  }
  const { rows: profiles } = await q(
    `SELECT opt_in, hidden FROM leaderboard_profiles WHERE user_id = $1`,
    [userId],
  );
  if (!profiles[0]?.opt_in || profiles[0].hidden) return { score: b.score, ranked: false };

  const { rows: ranked } = await q(
    `INSERT INTO leaderboard_battle_daily (game_id, date, user_id, score, turns, mons_left,
       hp_permille, red_kos, outcome, play_id, completed_at, coached, difficulty)
     VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, now(), $11, $12)
     ON CONFLICT (game_id, date, difficulty, user_id) DO NOTHING
     RETURNING user_id`,
    [
      play.game_id,
      play.date,
      userId,
      b.score,
      b.turns,
      b.left,
      b.hpPermille,
      b.redKos,
      b.outcome,
      play.id,
      b.coached,
      play.difficulty,
    ],
  );
  if (!ranked[0]) return { score: b.score, ranked: false };

  await q(
    `INSERT INTO leaderboard_battle_season (game_id, difficulty, month, user_id, points,
       days_played, wins, updated_at)
     VALUES ($1, $6, $2, $3, $4, 1, $5, now())
     ON CONFLICT (game_id, difficulty, month, user_id) DO UPDATE SET
       points = leaderboard_battle_season.points + EXCLUDED.points,
       days_played = leaderboard_battle_season.days_played + 1,
       wins = leaderboard_battle_season.wins + EXCLUDED.wins,
       updated_at = now()`,
    [
      play.game_id,
      play.date.slice(0, 7),
      userId,
      b.score,
      b.outcome === 'won' ? 1 : 0,
      play.difficulty,
    ],
  );
  return { score: b.score, ranked: true };
}
