import type { Pool } from '@neondatabase/serverless';
import { withRls } from '../db/client.js';

export class ClaimConflictError extends Error {
  constructor(message = 'Session already claimed by another account') {
    super(message);
    this.name = 'ClaimConflictError';
  }
}

/**
 * Attach anon play progress to a Better Auth user after sign-in / verification.
 * Enforces claim-once: a session bound to a different user cannot be reclaimed.
 */
export async function claimSession(
  pool: Pool,
  sessionId: string,
  userId: string,
): Promise<{ migratedPlays: number; migratedStreaks: number }> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: sessionRows } = await q(`SELECT user_id FROM sessions WHERE id = $1`, [
      sessionId,
    ]);
    const current = sessionRows[0]?.user_id;
    if (current != null && String(current) !== userId) {
      throw new ClaimConflictError();
    }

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
