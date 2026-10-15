import type { Pool } from '@neondatabase/serverless';
import {
  summitDayCandidate,
  summitDayPreview,
  validateSummitOverride,
  type SummitDayPreview,
} from '@encore/game-summit/admin';
import { GENERATOR_VERSION, isOfficialDay, summitContent } from '@encore/game-summit';
import { withAdminDb, withRls, type QueryFn } from '../db/client.js';
import { writeAudit } from './admin.js';
import { isSummitChallengeId } from './puzzles.js';

export interface SummitOverridePayload {
  gameId: string;
  difficulty: 'medium';
  encodedPuzzle: string;
  generatorVersion: number;
  seed: null;
  source: 'summit_override';
  date: string;
}

/** The staff override for a date, read with the caller's own RLS context. */
export async function summitOverrideEncoded(
  q: QueryFn,
  gameId: string,
  date: string,
): Promise<string | null> {
  const { rows } = await q(
    `SELECT encoded FROM summit_daily_overrides WHERE game_id = $1 AND play_date = $2::date`,
    [gameId, date],
  );
  return rows[0] ? String(rows[0].encoded) : null;
}

/** `GET /v1/puzzles/:game` for Summit: the override, or null (the client generates). */
export async function fetchSummitOverride(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
  date: string,
): Promise<SummitOverridePayload | null> {
  if (!isSummitChallengeId(gameId)) return null;
  const encoded = await withRls(pool, sessionId, userId, (q) =>
    summitOverrideEncoded(q, gameId, date),
  );
  if (!encoded) return null;
  return {
    gameId,
    difficulty: 'medium',
    encodedPuzzle: encoded,
    generatorVersion: GENERATOR_VERSION,
    seed: null,
    source: 'summit_override',
    date,
  };
}

function addUtcDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Today plus the next 29 UTC days. */
export function defaultSummitRange(today: string): { from: string; to: string } {
  return { from: today, to: addUtcDays(today, 29) };
}

export interface SummitCalendarDay extends SummitDayPreview {
  override: {
    preview: Omit<SummitDayPreview, 'attempt' | 'pinned'> | null;
    note: string | null;
    updatedAt: string;
    updatedBy: string | null;
  } | null;
  /** Overrides are only for future dates, so nobody has started the battle. */
  editable: boolean;
}

/** `/admin/summit`: generated battle, balance, simulated win rate and override per date. */
export async function listSummitCalendar(
  pool: Pool,
  gameId: string,
  from: string,
  to: string,
  today: string,
): Promise<{ gameId: string; from: string; to: string; today: string; days: SummitCalendarDay[] }> {
  const overrides = await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT play_date::text AS play_date, encoded, note, updated_at,
              updated_by::text AS updated_by
       FROM summit_daily_overrides
       WHERE game_id = $1 AND play_date >= $2::date AND play_date <= $3::date`,
      [gameId, from, to],
    );
    return new Map(rows.map((r) => [String(r.play_date), r]));
  });
  const days: SummitCalendarDay[] = [];
  const versions = summitContent.list('challenge').filter((c) => c.id === gameId);
  for (let date = from; date <= to; date = addUtcDays(date, 1)) {
    // Weekly challenges only have battles on their days.
    if (!isOfficialDay(date, versions)) continue;
    const row = overrides.get(date);
    let override: SummitCalendarDay['override'] = null;
    if (row) {
      const check = validateSummitOverride(gameId, date, String(row.encoded));
      override = {
        preview: check.ok ? check.preview : null,
        note: (row.note as string | null) ?? null,
        updatedAt: String(row.updated_at),
        updatedBy: (row.updated_by as string | null) ?? null,
      };
    }
    days.push({ ...summitDayPreview(date, gameId), override, editable: date > today });
  }
  return { gameId, from, to, today, days };
}

export class SummitOverrideError extends Error {
  constructor(
    readonly code: 'past_date' | 'bad_puzzle' | 'wrong_version' | 'unbalanced' | 'bad_request',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Set a date's battle to another fair-day candidate (`attempt`) or a pasted
 * encoded puzzle. Future dates only: a started battle keeps its puzzle and
 * still verifies against the day it began.
 */
export async function upsertSummitOverride(
  pool: Pool,
  actorUserId: string,
  input: {
    gameId: string;
    date: string;
    today: string;
    attempt?: number;
    encoded?: string;
    note?: string | null;
  },
): Promise<{ ok: true; encoded: string }> {
  if (input.date <= input.today) {
    throw new SummitOverrideError('past_date', 'Only future dates can be overridden');
  }
  let encoded: string;
  if (typeof input.attempt === 'number') {
    try {
      encoded = summitDayCandidate(input.date, input.attempt, input.gameId).encoded;
    } catch (error) {
      throw new SummitOverrideError('bad_request', (error as Error).message);
    }
  } else if (typeof input.encoded === 'string') {
    encoded = input.encoded;
  } else {
    throw new SummitOverrideError('bad_request', 'attempt or encoded is required');
  }
  const check = validateSummitOverride(input.gameId, input.date, encoded);
  if (!check.ok) throw new SummitOverrideError(check.code, check.error);
  await withAdminDb(pool, async (q) => {
    await q(
      `INSERT INTO summit_daily_overrides (game_id, play_date, encoded, note, updated_by, updated_at)
       VALUES ($1, $2::date, $3, $4, $5::uuid, now())
       ON CONFLICT (game_id, play_date) DO UPDATE SET
         encoded = EXCLUDED.encoded,
         note = EXCLUDED.note,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [input.gameId, input.date, check.encoded, input.note ?? null, actorUserId],
    );
    await writeAudit(q, actorUserId, 'summit.daily.override', 'summit_daily', input.gameId, {
      date: input.date,
      encoded: check.encoded,
      ...(typeof input.attempt === 'number' ? { attempt: input.attempt } : {}),
    });
  });
  return { ok: true, encoded: check.encoded };
}

export async function clearSummitOverride(
  pool: Pool,
  actorUserId: string,
  gameId: string,
  date: string,
  today: string,
): Promise<{ ok: true }> {
  if (date <= today) {
    throw new SummitOverrideError('past_date', 'Only future dates can be changed');
  }
  await withAdminDb(pool, async (q) => {
    await q(`DELETE FROM summit_daily_overrides WHERE game_id = $1 AND play_date = $2::date`, [
      gameId,
      date,
    ]);
    await writeAudit(q, actorUserId, 'summit.daily.clear', 'summit_daily', gameId, { date });
  });
  return { ok: true };
}

/** A day's battle leaderboard for moderation, hidden entries included. */
export async function listSummitBattleEntries(
  pool: Pool,
  gameId: string,
  date: string,
  difficulty = 'medium',
) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT d.user_id::text AS user_id, p.display_name, d.score, d.turns, d.outcome,
              d.hidden, d.play_id::text AS play_id, d.difficulty, r.verify_status, r.verify_note
       FROM leaderboard_battle_daily d
       LEFT JOIN leaderboard_profiles p ON p.user_id = d.user_id
       LEFT JOIN battle_results r ON r.play_id = d.play_id
       WHERE d.game_id = $1 AND d.date = $2::date AND d.difficulty = $3
       ORDER BY d.score DESC, d.turns ASC, d.completed_at ASC
       LIMIT 100`,
      [gameId, date, difficulty],
    );
    return rows.map((r) => ({
      userId: String(r.user_id),
      displayName: String(r.display_name ?? ''),
      score: Number(r.score),
      turns: Number(r.turns),
      outcome: String(r.outcome),
      hidden: Boolean(r.hidden),
      playId: String(r.play_id),
      difficulty: String(r.difficulty ?? 'medium'),
      /** Server verification verdict (null until checked). */
      verify:
        r.verify_status === null || r.verify_status === undefined
          ? null
          : {
              status: String(r.verify_status),
              note: r.verify_note === null ? null : String(r.verify_note),
            },
    }));
  });
}
