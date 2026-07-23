import type { Pool } from '@neondatabase/serverless';
import { withRls } from '../db/client.js';

/**
 * Attach anon play progress to a Better Auth user after sign-in / verification.
 */
export async function claimSession(
  pool: Pool,
  sessionId: string,
  userId: string,
): Promise<{ migratedPlays: number; migratedStreaks: number }> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: playRows } = await q(
      `UPDATE plays SET user_id = $2 WHERE session_id = $1 AND user_id IS NULL RETURNING id`,
      [sessionId, userId],
    );
    const { rows: streakRows } = await q(
      `UPDATE streaks SET user_id = $2 WHERE session_id = $1 AND user_id IS NULL RETURNING id`,
      [sessionId, userId],
    );
    await q(`UPDATE sessions SET user_id = $2 WHERE id = $1`, [sessionId, userId]);

    return {
      migratedPlays: playRows.length,
      migratedStreaks: streakRows.length,
    };
  });
}
