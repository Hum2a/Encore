import type { Pool } from '@neondatabase/serverless';
import {
  verifyStoredBattle,
  type StoredBattleRow,
  type VerifyRuntimeFactory,
} from '@encore/game-summit';
import { withAdminDb, type QueryFn } from '../db/client.js';

/**
 * Optional server verification (D10, Summit v2). Ranked official battles
 * from closed days are re-simulated with the pinned engine; each gets a
 * verdict in `battle_results.verify_status` (`ok`, `mismatch`, `error`).
 * Mismatches are listed for moderation; nothing is hidden automatically.
 *
 * The simulator is not part of the default Worker bundle. It is loaded from
 * `summit-verify-engine.mjs`, built by `npm run summit:verify:engine` and
 * deployed only when verification is switched on (`SUMMIT_SERVER_VERIFY`,
 * paid Workers plan for the CPU). Without it this is a no-op.
 */

/** Module name kept out of the bundler's static graph on purpose. */
const ENGINE_MODULE = './summit-verify-engine.mjs';

export async function loadVerifyEngine(
  specifier: string = ENGINE_MODULE,
): Promise<VerifyRuntimeFactory | null> {
  try {
    const engine = (await import(/* @vite-ignore */ specifier)) as {
      BattleRuntime: new (
        setup: Parameters<VerifyRuntimeFactory>[0],
      ) => ReturnType<VerifyRuntimeFactory>;
    };
    return (setup) => new engine.BattleRuntime(setup);
  } catch {
    return null;
  }
}

export interface VerifyRunOptions {
  /** Only days before this one (today's battles are never checked). */
  before: string;
  /** One day only (admin "verify this day"). */
  date?: string;
  /** Battles per run (the CPU budget). */
  limit: number;
}

export interface VerifyRunSummary {
  checked: number;
  /** Battles the engine reproduced exactly. */
  passed: number;
  mismatch: number;
  error: number;
  ms: number;
}

/** Re-simulate the highest-ranked unchecked entries and store their verdicts. */
export async function verifyRankedBattles(
  pool: Pool,
  engine: VerifyRuntimeFactory,
  options: VerifyRunOptions,
  now: () => number = () => performance.now(),
): Promise<VerifyRunSummary> {
  return withAdminDb(pool, (q) => verifyWith(q, engine, options, now));
}

export async function verifyWith(
  q: QueryFn,
  engine: VerifyRuntimeFactory,
  options: VerifyRunOptions,
  now: () => number = () => performance.now(),
): Promise<VerifyRunSummary> {
  const started = now();
  const limit = Math.min(Math.max(Math.trunc(options.limit), 1), 200);
  const params: unknown[] = [options.before, limit];
  if (options.date) params.push(options.date);
  const { rows } = await q(
    `SELECT r.play_id, r.game_id, r.journal, r.outcome, r.mons_left, r.hp_permille, r.turns,
            r.red_kos
     FROM battle_results r
     JOIN leaderboard_battle_daily d ON d.play_id = r.play_id
     WHERE r.verify_status IS NULL AND r.mode = 'daily' AND r.date < $1::date
       ${options.date ? 'AND r.date = $3::date' : ''}
     ORDER BY r.date DESC, d.score DESC, d.turns ASC
     LIMIT $2`,
    params,
  );
  const summary: VerifyRunSummary = { checked: 0, passed: 0, mismatch: 0, error: 0, ms: 0 };
  for (const row of rows) {
    const verdict = verifyStoredBattle(row as unknown as StoredBattleRow, engine);
    await q(
      `UPDATE battle_results SET verify_status = $2, verify_note = $3, verified_at = now()
       WHERE play_id = $1::uuid`,
      [row.play_id, verdict.status, verdict.note],
    );
    summary.checked++;
    summary[verdict.status === 'ok' ? 'passed' : verdict.status]++;
  }
  summary.ms = Math.round(now() - started);
  return summary;
}

/** Entries with a mismatch (or engine error), newest first, for moderation. */
export async function listVerifyIssues(pool: Pool, limit = 100) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT r.play_id::text AS play_id, r.game_id, r.date::text AS date, r.difficulty,
              r.verify_status, r.verify_note, r.verified_at, r.score, d.hidden,
              p.display_name, r.user_id::text AS user_id
       FROM battle_results r
       LEFT JOIN leaderboard_battle_daily d ON d.play_id = r.play_id
       LEFT JOIN leaderboard_profiles p ON p.user_id = r.user_id
       WHERE r.verify_status IN ('mismatch', 'error')
       ORDER BY r.verified_at DESC
       LIMIT $1`,
      [Math.min(Math.max(limit, 1), 500)],
    );
    return rows.map((r) => ({
      playId: String(r.play_id),
      gameId: String(r.game_id),
      date: String(r.date).slice(0, 10),
      difficulty: String(r.difficulty ?? 'medium'),
      status: String(r.verify_status) as 'mismatch' | 'error',
      note: r.verify_note === null ? null : String(r.verify_note),
      score: Number(r.score),
      hidden: Boolean(r.hidden),
      displayName: r.display_name === null ? null : String(r.display_name),
      userId: r.user_id === null ? null : String(r.user_id),
    }));
  });
}
