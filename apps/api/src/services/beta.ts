import type { Pool } from '@neondatabase/serverless';
import { betaFlagsForTester } from '@encore/shared';
import type { ApiEnv } from '../env.js';
import { query, withAdminDb } from '../db/client.js';
import { writeAudit } from './admin.js';

function parseEmailList(raw: string | undefined): Set<string> {
  if (!raw?.trim()) return new Set();
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** True when email is on the BETA_TESTER_EMAILS allowlist. */
export function bootstrapBetaForEmail(env: ApiEnv, email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return parseEmailList(env.BETA_TESTER_EMAILS).has(normalized);
}

export async function getUserBetaTester(pool: Pool, userId: string): Promise<boolean> {
  const rows = await query(pool, `SELECT is_beta_tester FROM users WHERE id = $1`, [userId]);
  return Boolean(rows[0]?.is_beta_tester);
}

/**
 * Set beta membership with DB trigger unlock. Owner/admin path only.
 */
export async function setUserBetaTester(
  pool: Pool,
  userId: string,
  isBetaTester: boolean,
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.allow_beta_change', 'on', true)`);
    const result = await client.query(
      `UPDATE users SET is_beta_tester = $2, updated_at = now()
       WHERE id = $1 RETURNING is_beta_tester`,
      [userId, isBetaTester],
    );
    await client.query('COMMIT');
    if (!result.rows[0]) throw new Error('User not found');
    return Boolean(result.rows[0].is_beta_tester);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Elevate from BETA_TESTER_EMAILS only (never revoke). Safe to call on each /me.
 */
export async function syncBootstrapBeta(
  pool: Pool,
  env: ApiEnv,
  userId: string,
  email: string,
): Promise<boolean> {
  const current = await getUserBetaTester(pool, userId);
  if (current) return true;
  if (!bootstrapBetaForEmail(env, email)) return false;
  return setUserBetaTester(pool, userId, true);
}

export async function adminSetUserBeta(
  pool: Pool,
  actorUserId: string,
  targetUserId: string,
  isBetaTester: boolean,
): Promise<{ ok: true; isBetaTester: boolean } | { ok: false; error: string; status: number }> {
  const exists = await withAdminDb(pool, async (q) => {
    const { rows } = await q(`SELECT id FROM users WHERE id = $1`, [targetUserId]);
    return rows.length > 0;
  });
  if (!exists) return { ok: false, error: 'User not found', status: 404 };

  const next = await setUserBetaTester(pool, targetUserId, isBetaTester);
  await withAdminDb(pool, async (q) => {
    await writeAudit(q, actorUserId, 'user.beta.set', 'user', targetUserId, {
      isBetaTester: next,
    });
  });
  return { ok: true, isBetaTester: next };
}

export function betaCapability(isBetaTester: boolean): {
  isBetaTester: boolean;
  betaFlags: string[];
} {
  return {
    isBetaTester,
    betaFlags: betaFlagsForTester(isBetaTester),
  };
}
