import { dailySeed, practiceSeed } from '@encore/engine-core';
import { awardStreakBadges } from './summit-badges.js';
import { nextStreakState, resetStreakOnFail } from '@encore/db';
import type { Pool } from '@neondatabase/serverless';
import type { PlayRecord } from '@encore/shared';
import type { CompletePlayBody, FailPlayBody, StartPlayBody } from '@encore/shared';
import { type QueryFn, withRls } from '../db/client.js';
import {
  MIN_ELAPSED_MS,
  parseCuratedCatalogueSeed,
  publishCatalogueResult,
  publishDailyResult,
  publishStreakResult,
} from './leaderboard.js';
import {
  isSummitPlay,
  playDate,
  publishBattleResult,
  type BattlePlayRow,
} from './summit-battles.js';

function battlePlay(play: Record<string, unknown>): BattlePlayRow {
  return {
    id: String(play.id),
    session_id: String(play.session_id),
    game_id: String(play.game_id),
    mode: play.mode as BattlePlayRow['mode'],
    date: playDate(play.date),
    difficulty: String(play.difficulty ?? 'medium'),
  };
}

function resolveSeed(body: StartPlayBody): string {
  if (body.mode === 'daily' && body.date) {
    return dailySeed(body.gameId, body.date, body.difficulty);
  }
  if (body.mode === 'archive' && body.date) {
    return dailySeed(body.gameId, body.date, body.difficulty);
  }
  if (body.mode === 'practice' && body.seed) {
    return practiceSeed(body.gameId, body.seed);
  }
  return body.seed ?? crypto.randomUUID();
}

function rowToPlay(row: Record<string, unknown>): PlayRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    gameId: String(row.game_id),
    mode: row.mode as PlayRecord['mode'],
    difficulty: row.difficulty as PlayRecord['difficulty'],
    status: row.status as PlayRecord['status'],
    ...(row.date ? { date: String(row.date) } : {}),
    seed: String(row.seed),
    elapsedMs: row.elapsed_ms === null ? null : Number(row.elapsed_ms),
    createdAt: new Date(String(row.created_at)).toISOString(),
    completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : null,
  };
}

/** L2: clamp client elapsed to server wall time since start. */
function clampElapsed(reported: number, createdAt: unknown): number {
  const started = createdAt ? new Date(String(createdAt)).getTime() : NaN;
  if (!Number.isFinite(started)) return reported;
  const serverDelta = Math.max(0, Date.now() - started);
  return Math.min(reported, serverDelta);
}

export async function startPlay(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  body: StartPlayBody,
): Promise<PlayRecord> {
  const seed = resolveSeed(body);
  const playId = crypto.randomUUID();

  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `INSERT INTO plays (id, session_id, user_id, game_id, mode, difficulty, status, date, seed)
       VALUES ($1, $2, $3, $4, $5, $6, 'started', $7, $8)
       RETURNING *`,
      [playId, sessionId, userId, body.gameId, body.mode, body.difficulty, body.date ?? null, seed],
    );
    return rowToPlay(rows[0]!);
  });
}

export async function completePlay(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  body: CompletePlayBody,
): Promise<PlayRecord> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: before } = await q(`SELECT * FROM plays WHERE id = $1 AND session_id = $2`, [
      body.playId,
      sessionId,
    ]);
    if (!before[0]) throw new Error('Play not found');

    let elapsedMs = body.elapsedMs;
    if (body.status === 'completed') {
      elapsedMs = clampElapsed(body.elapsedMs, before[0].created_at);
      const curated =
        before[0].mode === 'practice'
          ? parseCuratedCatalogueSeed(String(before[0].seed ?? ''))
          : null;
      if ((before[0].mode === 'daily' || curated) && elapsedMs < MIN_ELAPSED_MS) {
        throw new Error('Elapsed time too low');
      }
    }

    const hintsUsed = body.hintsUsed ?? 0;

    const { rows } = await q(
      `UPDATE plays
       SET status = $2, elapsed_ms = $3, moves = $4, hints_used = $5, completed_at = now()
       WHERE id = $1 AND session_id = $6
       RETURNING *`,
      [body.playId, body.status, elapsedMs, body.moves ?? null, hintsUsed, sessionId],
    );
    if (!rows[0]) throw new Error('Play not found');

    const play = rows[0];
    const summit = isSummitPlay(play);
    if (summit) {
      // Server-verified battle result; a bad or missing payload rolls the completion back.
      await publishBattleResult(q, {
        play: battlePlay(play),
        userId,
        status: body.status,
        battle: body.battle,
        elapsedMs,
      });
    }
    if (body.status === 'completed' && play.mode === 'daily' && play.date) {
      const streak = await updateStreak(
        q,
        sessionId,
        userId,
        String(play.game_id),
        String(play.date),
      );
      if (userId) {
        // Summit ranks by Battle Score (leaderboard_battle_daily), not by time.
        if (!summit) {
          await publishDailyResult(q, {
            userId,
            gameId: String(play.game_id),
            date: String(play.date),
            difficulty: String(play.difficulty),
            elapsedMs,
            hintsUsed,
            playId: String(play.id),
          });
        }
        if (streak && summit) {
          await awardStreakBadges(q, {
            userId,
            gameId: String(play.game_id),
            playId: String(play.id),
            currentStreak: streak.currentStreak,
          });
        }
        if (streak) {
          await publishStreakResult(q, {
            userId,
            gameId: String(play.game_id),
            currentStreak: streak.currentStreak,
            maxStreak: streak.maxStreak,
          });
        }
      }
    }

    if (body.status === 'completed' && play.mode === 'practice' && userId) {
      const curated = parseCuratedCatalogueSeed(String(play.seed ?? ''));
      if (curated) {
        await publishCatalogueResult(q, {
          userId,
          gameId: String(play.game_id),
          catalogVersion: curated.catalogVersion,
          token: curated.token,
          elapsedMs,
          hintsUsed,
          playId: String(play.id),
        });
      }
    }

    if (body.status === 'failed' && play.mode === 'daily' && play.date) {
      await resetDailyStreak(q, sessionId, userId, String(play.game_id), String(play.date));
    }

    return rowToPlay(play);
  });
}

export async function failPlay(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  body: FailPlayBody,
): Promise<PlayRecord> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `UPDATE plays
       SET status = 'failed', elapsed_ms = $2, completed_at = now()
       WHERE id = $1 AND session_id = $3
       RETURNING *`,
      [body.playId, body.elapsedMs ?? null, sessionId],
    );
    if (!rows[0]) throw new Error('Play not found');
    const play = rows[0];
    if (isSummitPlay(play)) {
      await publishBattleResult(q, {
        play: battlePlay(play),
        userId,
        status: 'failed',
        battle: body.battle,
        elapsedMs: Number(body.elapsedMs ?? 0),
      });
    }
    if (play.mode === 'daily' && play.date) {
      await resetDailyStreak(q, sessionId, userId, String(play.game_id), String(play.date));
    }
    return rowToPlay(play);
  });
}

async function updateStreak(
  q: QueryFn,
  sessionId: string,
  userId: string | null,
  gameId: string,
  completedDate: string,
): Promise<{ currentStreak: number; maxStreak: number } | null> {
  const { rows: existing } = await q(
    `SELECT current_streak, max_streak, last_completed_date FROM streaks
     WHERE session_id = $1 AND game_id = $2 LIMIT 1`,
    [sessionId, gameId],
  );

  const prev =
    existing[0] !== undefined
      ? {
          currentStreak: Number(existing[0].current_streak),
          maxStreak: Number(existing[0].max_streak),
          lastCompletedDate: existing[0].last_completed_date
            ? String(existing[0].last_completed_date)
            : null,
        }
      : { currentStreak: 0, maxStreak: 0, lastCompletedDate: null };

  const next = nextStreakState(prev, completedDate);

  if (existing[0]) {
    await q(
      `UPDATE streaks SET current_streak = $3, max_streak = $4, last_completed_date = $5, user_id = COALESCE($6, user_id)
       WHERE session_id = $1 AND game_id = $2`,
      [sessionId, gameId, next.currentStreak, next.maxStreak, next.lastCompletedDate, userId],
    );
  } else {
    await q(
      `INSERT INTO streaks (session_id, user_id, game_id, current_streak, max_streak, last_completed_date)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [sessionId, userId, gameId, next.currentStreak, next.maxStreak, next.lastCompletedDate],
    );
  }
  return { currentStreak: next.currentStreak, maxStreak: next.maxStreak };
}

async function resetDailyStreak(
  q: QueryFn,
  sessionId: string,
  userId: string | null,
  gameId: string,
  failedDate: string,
): Promise<void> {
  const { rows: existing } = await q(
    `SELECT current_streak, max_streak, last_completed_date FROM streaks
     WHERE session_id = $1 AND game_id = $2 LIMIT 1`,
    [sessionId, gameId],
  );
  if (!existing[0]) return;

  const prev = {
    currentStreak: Number(existing[0].current_streak),
    maxStreak: Number(existing[0].max_streak),
    lastCompletedDate: existing[0].last_completed_date
      ? String(existing[0].last_completed_date)
      : null,
  };
  const next = resetStreakOnFail(prev, failedDate);
  if (next.currentStreak === prev.currentStreak) return;

  await q(
    `UPDATE streaks SET current_streak = $3, user_id = COALESCE($4, user_id)
     WHERE session_id = $1 AND game_id = $2`,
    [sessionId, gameId, next.currentStreak, userId],
  );
  // Keep the public Streaks board in step (it only changed on wins before).
  if (userId) {
    await publishStreakResult(q, {
      userId,
      gameId,
      currentStreak: next.currentStreak,
      maxStreak: prev.maxStreak,
    });
  }
}

export async function getPlayById(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  playId: string,
): Promise<PlayRecord | null> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(`SELECT * FROM plays WHERE id = $1 LIMIT 1`, [playId]);
    if (!rows[0]) return null;
    return rowToPlay(rows[0]);
  });
}
