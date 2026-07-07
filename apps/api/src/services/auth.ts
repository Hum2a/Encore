import type { Pool } from '@neondatabase/serverless';
import { hashToken } from '../lib/crypto.js';
import { withRls } from '../db/client.js';

async function withAuthBypass<T>(pool: Pool, fn: (pool: Pool) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.bypass_rls', 'on', true)`);
    const proxy = {
      query: (text: string, params?: unknown[]) => client.query(text, params),
    } as Pool;
    const result = await fn(proxy);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function requestMagicLink(
  pool: Pool,
  email: string,
  secret: string,
): Promise<{ token: string }> {
  const token = crypto.randomUUID().replace(/-/g, '');
  const tokenHash = await hashToken(token, secret);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  await pool.query(`INSERT INTO auth_tokens (email, token_hash, expires_at) VALUES ($1, $2, $3)`, [
    email.toLowerCase(),
    tokenHash,
    expiresAt,
  ]);

  return { token };
}

export async function verifyMagicLink(
  pool: Pool,
  email: string,
  token: string,
  secret: string,
): Promise<{ userId: string }> {
  const tokenHash = await hashToken(token, secret);

  return withAuthBypass(pool, async (bypassPool) => {
    const rows = await bypassPool.query(
      `SELECT id FROM auth_tokens
       WHERE email = $1 AND token_hash = $2 AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1`,
      [email.toLowerCase(), tokenHash],
    );
    if (!rows.rows[0]) throw new Error('Invalid or expired token');

    await bypassPool.query(`DELETE FROM auth_tokens WHERE email = $1`, [email.toLowerCase()]);

    const existing = await bypassPool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [
      email.toLowerCase(),
    ]);
    if (existing.rows[0]) {
      return { userId: String(existing.rows[0].id) };
    }

    const userId = crypto.randomUUID();
    await bypassPool.query(`INSERT INTO users (id, email, email_verified) VALUES ($1, $2, true)`, [
      userId,
      email.toLowerCase(),
    ]);
    return { userId };
  });
}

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
