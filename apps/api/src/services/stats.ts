import type { Pool } from '@neondatabase/serverless';
import type { ArchiveResponse, StatsResponse } from '@encore/shared';
import { withRls } from '../db/client.js';

/** Finished plays exclude abandoned `started` rows. */
export function finishedPlayCounts(rows: readonly { status: unknown }[]): {
  plays: number;
  wins: number;
} {
  let plays = 0;
  let wins = 0;
  for (const row of rows) {
    if (row.status === 'completed') {
      plays += 1;
      wins += 1;
    } else if (row.status === 'failed') {
      plays += 1;
    }
  }
  return { plays, wins };
}

/** Guess counts from completed plays (`plays.moves`). */
export function guessHistogramFromRows(
  rows: readonly { status: unknown; moves?: unknown }[],
): number[] {
  const guessHistogram: number[] = [];
  for (const row of rows) {
    if (row.status !== 'completed' || row.moves == null) continue;
    const n = Number(row.moves);
    if (!Number.isInteger(n) || n < 1) continue;
    while (guessHistogram.length < n) guessHistogram.push(0);
    guessHistogram[n - 1] = (guessHistogram[n - 1] ?? 0) + 1;
  }
  return guessHistogram;
}

export async function getStats(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
): Promise<StatsResponse> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: playRows } = await q(
      `SELECT status, elapsed_ms, moves FROM plays WHERE game_id = $1`,
      [gameId],
    );
    const { rows: streakRows } = await q(
      `SELECT current_streak, max_streak FROM streaks WHERE game_id = $1 LIMIT 1`,
      [gameId],
    );

    const { plays, wins } = finishedPlayCounts(playRows);
    const guessHistogram = guessHistogramFromRows(playRows);
    const completedTimes = playRows
      .filter((r) => r.status === 'completed' && r.elapsed_ms !== null)
      .map((r) => Number(r.elapsed_ms));
    const bestTimeMs = completedTimes.length > 0 ? Math.min(...completedTimes) : null;

    const streak = streakRows[0];

    return {
      gameId,
      plays,
      wins,
      winRate: plays === 0 ? 0 : wins / plays,
      bestTimeMs,
      currentStreak: streak ? Number(streak.current_streak) : 0,
      maxStreak: streak ? Number(streak.max_streak) : 0,
      ...(guessHistogram.length > 0 ? { guessHistogram } : {}),
    };
  });
}

export async function getArchive(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
): Promise<ArchiveResponse> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: dailyRows } = await q(
      `SELECT date, difficulty, seed FROM daily_index WHERE game_id = $1 ORDER BY date DESC LIMIT 90`,
      [gameId],
    );

    const { rows: playRows } = await q(
      `SELECT date, difficulty, status, elapsed_ms FROM plays
       WHERE game_id = $1 AND mode IN ('daily', 'archive') AND date IS NOT NULL`,
      [gameId],
    );

    const playByKey = new Map<string, { completed: boolean; elapsedMs: number | null }>();
    for (const row of playRows) {
      const key = `${String(row.date)}:${String(row.difficulty)}`;
      playByKey.set(key, {
        completed: row.status === 'completed',
        elapsedMs: row.elapsed_ms === null ? null : Number(row.elapsed_ms),
      });
    }

    const entries = dailyRows.map((row) => {
      const key = `${String(row.date)}:${String(row.difficulty)}`;
      const play = playByKey.get(key);
      return {
        date: String(row.date),
        difficulty: row.difficulty as ArchiveResponse['entries'][number]['difficulty'],
        completed: play?.completed ?? false,
        elapsedMs: play?.elapsedMs ?? null,
      };
    });

    return { gameId, entries };
  });
}
