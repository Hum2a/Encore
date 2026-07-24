import type { Pool } from '@neondatabase/serverless';
import { withAdminDb } from '../db/client.js';

const MAX_FAILURES = 10;
const WINDOW_MS = 10 * 60_000;

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function assertNotLocked(
  pool: Pool,
  email: string,
  ip: string | null,
): Promise<{ locked: boolean; retryAfterSec?: number }> {
  const emailKey = email.trim().toLowerCase();
  const ipHash = await sha256Hex(ip ?? 'unknown');
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT failures, window_started_at, locked_until FROM auth_login_attempts
       WHERE email_key = $1 AND ip_hash = $2`,
      [emailKey, ipHash],
    );
    if (!rows.length) return { locked: false };
    const lockedUntil = rows[0]?.locked_until
      ? new Date(String(rows[0].locked_until)).getTime()
      : 0;
    if (lockedUntil > Date.now()) {
      return { locked: true, retryAfterSec: Math.ceil((lockedUntil - Date.now()) / 1000) };
    }
    return { locked: false };
  });
}

export async function recordLoginFailure(
  pool: Pool,
  email: string,
  ip: string | null,
): Promise<void> {
  const emailKey = email.trim().toLowerCase();
  const ipHash = await sha256Hex(ip ?? 'unknown');
  const now = Date.now();
  await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT failures, window_started_at, locked_until FROM auth_login_attempts
       WHERE email_key = $1 AND ip_hash = $2`,
      [emailKey, ipHash],
    );
    if (!rows.length) {
      await q(
        `INSERT INTO auth_login_attempts (email_key, ip_hash, failures, window_started_at)
         VALUES ($1, $2, 1, now())`,
        [emailKey, ipHash],
      );
      return;
    }
    const windowStart = new Date(String(rows[0]!.window_started_at)).getTime();
    let failures = Number(rows[0]!.failures ?? 0);
    if (now - windowStart > WINDOW_MS) {
      failures = 1;
      await q(
        `UPDATE auth_login_attempts
         SET failures = 1, window_started_at = now(), locked_until = NULL, updated_at = now()
         WHERE email_key = $1 AND ip_hash = $2`,
        [emailKey, ipHash],
      );
      return;
    }
    failures += 1;
    const lockedUntil = failures >= MAX_FAILURES ? new Date(now + WINDOW_MS).toISOString() : null;
    await q(
      `UPDATE auth_login_attempts
       SET failures = $3, locked_until = $4::timestamptz, updated_at = now()
       WHERE email_key = $1 AND ip_hash = $2`,
      [emailKey, ipHash, failures, lockedUntil],
    );
  });
}

export async function clearLoginFailures(
  pool: Pool,
  email: string,
  ip: string | null,
): Promise<void> {
  const emailKey = email.trim().toLowerCase();
  const ipHash = await sha256Hex(ip ?? 'unknown');
  await withAdminDb(pool, async (q) => {
    await q(`DELETE FROM auth_login_attempts WHERE email_key = $1 AND ip_hash = $2`, [
      emailKey,
      ipHash,
    ]);
  });
}
