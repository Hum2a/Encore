import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv } from '../env.js';
import { withAdminDb } from '../db/client.js';
import { deleteUserAnalytics, exportUserAnalytics } from './analytics-admin.js';

export async function isUserSoftDeleted(pool: Pool, userId: string): Promise<boolean> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(`SELECT deleted_at FROM users WHERE id = $1`, [userId]);
    return Boolean(rows[0]?.deleted_at);
  });
}

export async function requestAccountDeletion(
  pool: Pool,
  userId: string,
): Promise<{ deletedAt: string }> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `UPDATE users SET deleted_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING deleted_at`,
      [userId],
    );
    if (!rows.length) {
      const again = await q(`SELECT deleted_at FROM users WHERE id = $1`, [userId]);
      return { deletedAt: String(again.rows[0]?.deleted_at ?? new Date().toISOString()) };
    }
    return { deletedAt: String(rows[0]!.deleted_at) };
  });
}

export async function cancelAccountDeletion(pool: Pool, userId: string): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await q(`UPDATE users SET deleted_at = NULL, updated_at = now() WHERE id = $1`, [userId]);
  });
}

export async function updateDisplayName(pool: Pool, userId: string, name: string): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await q(`UPDATE users SET name = $2, updated_at = now() WHERE id = $1 AND deleted_at IS NULL`, [
      userId,
      name.slice(0, 80),
    ]);
  });
}

export async function listUserSessions(pool: Pool, userId: string) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT id, token, expires_at, created_at, updated_at, ip_address, user_agent
       FROM auth_session WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      expiresAt: String(r.expires_at),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      ipHash: r.ip_address ? String(r.ip_address) : null,
      userAgent: r.user_agent ? String(r.user_agent).slice(0, 160) : null,
    }));
  });
}

export async function revokeUserSession(
  pool: Pool,
  userId: string,
  sessionId: string,
): Promise<boolean> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `DELETE FROM auth_session WHERE id = $1 AND user_id = $2 RETURNING id`,
      [sessionId, userId],
    );
    return rows.length > 0;
  });
}

export async function revokeAllUserSessions(pool: Pool, userId: string): Promise<number> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(`DELETE FROM auth_session WHERE user_id = $1 RETURNING id`, [userId]);
    return rows.length;
  });
}

export async function exportIdentityBundle(pool: Pool, userId: string) {
  return withAdminDb(pool, async (q) => {
    const { rows: users } = await q(
      `SELECT id, email, name, email_verified, role, created_at, updated_at, deleted_at
       FROM users WHERE id = $1`,
      [userId],
    );
    const { rows: sessions } = await q(
      `SELECT id, expires_at, created_at, ip_address, user_agent FROM auth_session WHERE user_id = $1`,
      [userId],
    );
    const { rows: accounts } = await q(
      `SELECT id, provider_id, account_id, created_at FROM auth_account WHERE user_id = $1`,
      [userId],
    );
    const { rows: plays } = await q(
      `SELECT id, game_id, mode, difficulty, status, date, seed, elapsed_ms, created_at, completed_at
       FROM plays WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5000`,
      [userId],
    );
    const { rows: streaks } = await q(
      `SELECT game_id, current_streak, max_streak, last_completed_date FROM streaks WHERE user_id = $1`,
      [userId],
    );
    const { rows: battles } = await q(
      `SELECT play_id, game_id, date, mode, outcome, forfeited, mons_left AS left, turns, score,
              completed_at
       FROM battle_results WHERE user_id = $1 ORDER BY completed_at DESC LIMIT 5000`,
      [userId],
    );
    const email = users[0]?.email ? String(users[0].email) : '';
    const { rows: emails } = email
      ? await q(
          `SELECT kind, status, created_at FROM email_events WHERE to_email = $1 ORDER BY created_at DESC LIMIT 500`,
          [email],
        )
      : { rows: [] };
    const { rows: feedbackTickets } = await q(
      `SELECT ticket_number, kind, status, body, diagnostics, created_at
       FROM contact_submissions WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
    const analytics = await exportUserAnalytics(pool, userId);
    const { rows: catalogue } = await q(
      `SELECT game_id, catalog_version, progress, updated_at
       FROM user_catalogue_progress WHERE user_id = $1`,
      [userId],
    );
    const { rows: playStates } = await q(
      `SELECT storage_key, progress_score, updated_at
       FROM user_play_states WHERE user_id = $1`,
      [userId],
    );
    const { rows: badges } = await q(
      `SELECT badge_id, game_id, play_id, earned_at FROM user_badges WHERE user_id = $1
       ORDER BY earned_at`,
      [userId],
    );
    return {
      user: users[0] ?? null,
      sessions: sessions.map((s) => ({
        id: s.id,
        expiresAt: s.expires_at,
        createdAt: s.created_at,
        ipAddress: s.ip_address,
        userAgent: s.user_agent,
      })),
      accounts,
      plays,
      streaks,
      summitBattles: battles,
      emailEvents: emails,
      feedbackTickets,
      analytics,
      catalogueProgress: catalogue,
      playStateKeys: playStates.map((r) => ({
        storageKey: r.storage_key,
        progressScore: r.progress_score,
        updatedAt: r.updated_at,
      })),
      summitBadges: badges.map((b) => ({
        badgeId: b.badge_id,
        gameId: b.game_id,
        playId: b.play_id,
        earnedAt: b.earned_at,
      })),
    };
  });
}

/** Hard purge identity; unlinks plays/streaks; clears analytics + BA rows. */
export async function hardPurgeUser(pool: Pool, userId: string, env?: ApiEnv): Promise<void> {
  if (env) {
    const { purgeBillingForUser } = await import('./billing.js');
    await purgeBillingForUser(pool, env, userId);
  } else {
    await withAdminDb(pool, async (q) => {
      await q(`DELETE FROM subscriptions WHERE user_id = $1`, [userId]);
      await q(`DELETE FROM billing_customers WHERE user_id = $1`, [userId]);
    });
  }
  await withAdminDb(pool, async (q) => {
    const { rows } = await q(`SELECT email FROM users WHERE id = $1`, [userId]);
    const email = rows[0]?.email ? String(rows[0].email) : '';
    await q(`UPDATE plays SET user_id = NULL WHERE user_id = $1`, [userId]);
    await q(`UPDATE battle_results SET user_id = NULL WHERE user_id = $1`, [userId]);
    await q(`UPDATE streaks SET user_id = NULL WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM contact_submissions WHERE user_id = $1`, [userId]);
    await q(`UPDATE sessions SET user_id = NULL WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM auth_session WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM auth_account WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM two_factor WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM passkey WHERE user_id = $1`, [userId]);
    if (email) {
      await q(`DELETE FROM email_events WHERE to_email = $1`, [email]);
      await q(`DELETE FROM auth_verification WHERE identifier = $1`, [email]);
    }
  });
  await deleteUserAnalytics(pool, userId);
  await withAdminDb(pool, async (q) => {
    await q(`DELETE FROM users WHERE id = $1`, [userId]);
  });
}

export async function purgeSoftDeletedUsers(
  pool: Pool,
  graceDays: number,
  env?: ApiEnv,
): Promise<number> {
  const ids = await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT id FROM users
       WHERE deleted_at IS NOT NULL
         AND deleted_at < now() - ($1::text || ' days')::interval`,
      [String(graceDays)],
    );
    return rows.map((r) => String(r.id));
  });
  for (const id of ids) {
    await hardPurgeUser(pool, id, env);
  }
  return ids.length;
}

export async function purgeOldEmailEvents(pool: Pool, days = 90): Promise<number> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `DELETE FROM email_events
       WHERE created_at < now() - ($1::text || ' days')::interval
       RETURNING id`,
      [String(days)],
    );
    return rows.length;
  });
}
