import type { Pool } from '@neondatabase/serverless';
import {
  isRoleElevation,
  parseRole,
  type Role,
} from '@encore/shared';
import type { ApiEnv } from '../env.js';
import { query } from '../db/client.js';

function parseEmailList(raw: string | undefined): Set<string> {
  if (!raw?.trim()) return new Set();
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** Desired bootstrap role from env allowlists (developer wins over admin). */
export function bootstrapRoleForEmail(env: ApiEnv, email: string): Role | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  if (parseEmailList(env.DEVELOPER_EMAILS).has(normalized)) return 'developer';
  if (parseEmailList(env.ADMIN_EMAILS).has(normalized)) return 'admin';
  return null;
}

export async function getUserRole(pool: Pool, userId: string): Promise<Role> {
  const rows = await query(pool, `SELECT role FROM users WHERE id = $1`, [userId]);
  return parseRole(rows[0]?.role);
}

/**
 * Set role with DB trigger unlock. Connection must be table owner / able to SET ROLE.
 * Never call from public client-controlled paths without staff auth.
 */
export async function setUserRole(pool: Pool, userId: string, role: Role): Promise<Role> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.allow_role_change', 'on', true)`);
    const result = await client.query(
      `UPDATE users SET role = $2, updated_at = now() WHERE id = $1 RETURNING role`,
      [userId, role],
    );
    await client.query('COMMIT');
    if (!result.rows[0]) throw new Error('User not found');
    return parseRole(result.rows[0].role);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Elevate from env allowlists only (never downgrade). Safe to call on each /me.
 */
export async function syncBootstrapRole(
  pool: Pool,
  env: ApiEnv,
  userId: string,
  email: string,
): Promise<Role> {
  const current = await getUserRole(pool, userId);
  const desired = bootstrapRoleForEmail(env, email);
  if (!desired || !isRoleElevation(current, desired)) return current;
  return setUserRole(pool, userId, desired);
}
