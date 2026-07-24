import type { Pool } from '@neondatabase/serverless';
import { canAssignRole, parseRole, type Role } from '@encore/shared';
import { withAdminDb, type QueryFn } from '../db/client.js';
import { setUserRole } from './roles.js';

export async function writeAudit(
  q: QueryFn,
  actorUserId: string,
  action: string,
  targetType?: string,
  targetId?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  await q(
    `INSERT INTO admin_audit (actor_user_id, action, target_type, target_id, meta)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [actorUserId, action, targetType ?? null, targetId ?? null, JSON.stringify(meta ?? {})],
  );
}

export async function getOverview(pool: Pool) {
  return withAdminDb(pool, async (q) => {
    const [users] = (
      await q(`
        SELECT
          count(*)::int AS total,
          count(*) FILTER (WHERE email_verified)::int AS verified,
          count(*) FILTER (WHERE role IN ('admin','developer'))::int AS staff
        FROM users
      `)
    ).rows;
    const [plays] = (
      await q(`
        SELECT
          count(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today,
          count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS week,
          count(*) FILTER (WHERE status = 'completed' AND created_at >= now() - interval '7 days')::int AS completed_week
        FROM plays
      `)
    ).rows;
    const [online] = (
      await q(`
        SELECT count(*)::int AS active
        FROM sessions
        WHERE last_seen_at >= now() - interval '5 minutes'
      `)
    ).rows;
    const [emails] = (
      await q(`
        SELECT count(*)::int AS sent_24h
        FROM email_events
        WHERE created_at >= now() - interval '24 hours'
      `)
    ).rows;
    const poolCounts = (
      await q(`
        SELECT game_id, difficulty, count(*)::int AS n
        FROM puzzle_pool
        GROUP BY game_id, difficulty
        ORDER BY game_id, difficulty
      `)
    ).rows;
    return {
      users: {
        total: Number(users?.total ?? 0),
        verified: Number(users?.verified ?? 0),
        staff: Number(users?.staff ?? 0),
      },
      plays: {
        today: Number(plays?.today ?? 0),
        week: Number(plays?.week ?? 0),
        completedWeek: Number(plays?.completed_week ?? 0),
      },
      onlineActive: Number(online?.active ?? 0),
      emailSent24h: Number(emails?.sent_24h ?? 0),
      poolCounts,
    };
  });
}

export async function listUsers(
  pool: Pool,
  opts: {
    q?: string;
    role?: string;
    verified?: boolean;
    beta?: boolean;
    limit: number;
    offset: number;
  },
) {
  return withAdminDb(pool, async (query) => {
    const params: unknown[] = [];
    const where: string[] = [];
    if (opts.q?.trim()) {
      params.push(`%${opts.q.trim().toLowerCase()}%`);
      where.push(`lower(u.email) LIKE $${params.length}`);
    }
    if (opts.role) {
      params.push(opts.role);
      where.push(`u.role = $${params.length}`);
    }
    if (opts.verified !== undefined) {
      params.push(opts.verified);
      where.push(`u.email_verified = $${params.length}`);
    }
    if (opts.beta !== undefined) {
      params.push(opts.beta);
      where.push(`u.is_beta_tester = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    params.push(opts.limit, opts.offset);
    const rows = (
      await query(
        `
        SELECT u.id, u.email, u.name, u.role, u.email_verified, u.is_beta_tester, u.created_at,
          (SELECT max(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id) AS last_seen_at,
          (SELECT max(p.created_at) FROM plays p WHERE p.user_id = u.id) AS last_play_at
        FROM users u
        ${whereSql}
        ORDER BY u.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}
        `,
        params,
      )
    ).rows;
    const countParams = params.slice(0, -2);
    const countRows = (
      await query(`SELECT count(*)::int AS total FROM users u ${whereSql}`, countParams)
    ).rows as { total: number }[];
    return { users: rows, total: Number(countRows[0]?.total ?? 0) };
  });
}

export async function getUserDetail(pool: Pool, userId: string) {
  return withAdminDb(pool, async (q) => {
    const userRows = (
      await q(
        `SELECT id, email, name, role, email_verified, is_beta_tester, created_at, updated_at
         FROM users WHERE id = $1`,
        [userId],
      )
    ).rows;
    if (!userRows[0]) return null;
    const sessions = (
      await q(
        `SELECT id, last_seen_at, created_at FROM sessions WHERE user_id = $1
         ORDER BY last_seen_at DESC LIMIT 20`,
        [userId],
      )
    ).rows;
    const plays = (
      await q(
        `SELECT id, game_id, mode, difficulty, status, date, seed, elapsed_ms, created_at, completed_at
         FROM plays WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [userId],
      )
    ).rows;
    const streaks = (
      await q(
        `SELECT id, game_id, current_streak, max_streak, last_completed_date
         FROM streaks WHERE user_id = $1`,
        [userId],
      )
    ).rows;
    const baRows = (
      await q(`SELECT count(*)::int AS n FROM auth_session WHERE user_id = $1`, [userId])
    ).rows as { n: number }[];
    return {
      user: userRows[0],
      sessions,
      plays,
      streaks,
      baSessionCount: Number(baRows[0]?.n ?? 0),
    };
  });
}

export async function adminSetUserRole(
  pool: Pool,
  actorUserId: string,
  actorRole: Role,
  targetUserId: string,
  nextRole: Role,
): Promise<{ ok: true; role: Role } | { ok: false; error: string; status: number }> {
  if (!canAssignRole(actorRole, nextRole)) {
    return { ok: false, error: 'Cannot assign this role', status: 403 };
  }
  const current = await withAdminDb(pool, async (q) => {
    const rows = await q(`SELECT role FROM users WHERE id = $1`, [targetUserId]);
    return rows.rows[0] ? parseRole(rows.rows[0].role) : null;
  });
  if (!current) return { ok: false, error: 'User not found', status: 404 };
  if (actorUserId === targetUserId && nextRole === 'user' && current !== 'user') {
    return {
      ok: false,
      error: 'Cannot demote your own account to user (would lose admin access)',
      status: 403,
    };
  }
  if (current === 'developer' && actorRole !== 'developer' && nextRole !== 'developer') {
    return { ok: false, error: 'Only developers can demote developers', status: 403 };
  }
  await setUserRole(pool, targetUserId, nextRole);
  await withAdminDb(pool, async (q) => {
    await writeAudit(q, actorUserId, 'user.role.set', 'user', targetUserId, {
      from: current,
      to: nextRole,
    });
  });
  return { ok: true, role: nextRole };
}

export async function listOnline(pool: Pool, withinMinutes: number) {
  return withAdminDb(pool, async (q) => {
    const rows = (
      await q(
        `
        SELECT s.id AS session_id, s.user_id, s.last_seen_at, u.email, u.role
        FROM sessions s
        LEFT JOIN users u ON u.id = s.user_id
        WHERE s.last_seen_at >= now() - ($1::text || ' minutes')::interval
        ORDER BY s.last_seen_at DESC
        LIMIT 200
        `,
        [String(withinMinutes)],
      )
    ).rows;
    return { withinMinutes, sessions: rows };
  });
}

export async function listPlays(
  pool: Pool,
  opts: {
    gameId?: string;
    status?: string;
    sessionId?: string;
    email?: string;
    limit: number;
    offset: number;
  },
) {
  return withAdminDb(pool, async (q) => {
    const params: unknown[] = [];
    const where: string[] = [];
    if (opts.gameId) {
      params.push(opts.gameId);
      where.push(`p.game_id = $${params.length}`);
    }
    if (opts.status) {
      params.push(opts.status);
      where.push(`p.status = $${params.length}`);
    }
    if (opts.sessionId) {
      params.push(opts.sessionId);
      where.push(`p.session_id = $${params.length}`);
    }
    if (opts.email?.trim()) {
      params.push(opts.email.trim().toLowerCase());
      where.push(`lower(u.email) = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    params.push(opts.limit, opts.offset);
    const plays = (
      await q(
        `
        SELECT p.id, p.game_id, p.mode, p.difficulty, p.status, p.date, p.seed,
               p.elapsed_ms, p.created_at, p.session_id, p.user_id, u.email
        FROM plays p
        LEFT JOIN users u ON u.id = p.user_id
        ${whereSql}
        ORDER BY p.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}
        `,
        params,
      )
    ).rows;
    return { plays };
  });
}

export async function listAudit(pool: Pool, limit: number, offset: number) {
  return withAdminDb(pool, async (q) => {
    const rows = (
      await q(
        `
        SELECT a.id, a.actor_user_id, a.action, a.target_type, a.target_id, a.meta, a.created_at,
               u.email AS actor_email
        FROM admin_audit a
        LEFT JOIN users u ON u.id = a.actor_user_id
        ORDER BY a.created_at DESC
        LIMIT $1 OFFSET $2
        `,
        [limit, offset],
      )
    ).rows;
    return { events: rows };
  });
}

export async function getAnalytics(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const signups = (
      await q(
        `
        SELECT date_trunc('day', created_at)::date::text AS day, count(*)::int AS n
        FROM users
        WHERE created_at >= now() - ($1::text || ' days')::interval
        GROUP BY 1 ORDER BY 1
        `,
        [String(days)],
      )
    ).rows;
    const playSeries = (
      await q(
        `
        SELECT date_trunc('day', created_at)::date::text AS day,
               status, count(*)::int AS n
        FROM plays
        WHERE created_at >= now() - ($1::text || ' days')::interval
        GROUP BY 1, 2 ORDER BY 1
        `,
        [String(days)],
      )
    ).rows;
    const byGame = (
      await q(
        `
        SELECT game_id, mode, difficulty, status, count(*)::int AS n
        FROM plays
        WHERE created_at >= now() - ($1::text || ' days')::interval
        GROUP BY 1, 2, 3, 4
        ORDER BY n DESC
        LIMIT 100
        `,
        [String(days)],
      )
    ).rows;
    return { days, signups, playSeries, byGame };
  });
}

export async function getPoolSummary(pool: Pool) {
  return withAdminDb(pool, async (q) => {
    const counts = (
      await q(
        `SELECT game_id, difficulty, count(*)::int AS n, min(created_at) AS oldest, max(created_at) AS newest
         FROM puzzle_pool GROUP BY game_id, difficulty ORDER BY game_id, difficulty`,
      )
    ).rows;
    return { counts };
  });
}

export async function listDailyIndex(pool: Pool, gameId?: string, limit = 60) {
  return withAdminDb(pool, async (q) => {
    const params: unknown[] = [limit];
    let sql = `SELECT game_id, date, difficulty, pool_id, seed FROM daily_index`;
    if (gameId) {
      params.unshift(gameId);
      sql += ` WHERE game_id = $1`;
      sql += ` ORDER BY date DESC LIMIT $2`;
    } else {
      sql += ` ORDER BY date DESC LIMIT $1`;
    }
    const rows = (await q(sql, params)).rows;
    return { entries: rows };
  });
}

export async function upsertDailyIndex(
  pool: Pool,
  actorUserId: string,
  entry: { gameId: string; date: string; difficulty: string; poolId?: string; seed?: string },
) {
  return withAdminDb(pool, async (q) => {
    await q(
      `
      INSERT INTO daily_index (game_id, date, difficulty, pool_id, seed)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (game_id, date, difficulty) DO UPDATE
      SET pool_id = EXCLUDED.pool_id, seed = EXCLUDED.seed
      `,
      [entry.gameId, entry.date, entry.difficulty, entry.poolId ?? null, entry.seed ?? null],
    );
    await writeAudit(
      q,
      actorUserId,
      'content.daily.upsert',
      'daily_index',
      `${entry.gameId}:${entry.date}:${entry.difficulty}`,
      entry,
    );
    return { ok: true as const };
  });
}

export async function wipePuzzlePool(pool: Pool, actorUserId: string, gameId?: string) {
  return withAdminDb(pool, async (q) => {
    if (gameId) {
      await q(`DELETE FROM puzzle_pool WHERE game_id = $1`, [gameId]);
    } else {
      await q(`DELETE FROM puzzle_pool`);
    }
    await writeAudit(q, actorUserId, 'content.pool.wipe', 'puzzle_pool', gameId ?? '*', {
      gameId: gameId ?? null,
    });
    return { ok: true as const };
  });
}

export async function listEmailEvents(pool: Pool, kind?: string, limit = 50) {
  return withAdminDb(pool, async (q) => {
    if (kind) {
      const rows = (
        await q(
          `SELECT id, kind, to_email, status, provider_id, created_at
           FROM email_events WHERE kind = $1 ORDER BY created_at DESC LIMIT $2`,
          [kind, limit],
        )
      ).rows;
      return { events: rows };
    }
    const rows = (
      await q(
        `SELECT id, kind, to_email, status, provider_id, created_at
         FROM email_events ORDER BY created_at DESC LIMIT $1`,
        [limit],
      )
    ).rows;
    return { events: rows };
  });
}

export async function recordEmailEvent(
  pool: Pool | null,
  kind: string,
  toEmail: string,
  status: string,
  providerId?: string,
): Promise<void> {
  if (!pool) return;
  try {
    await withAdminDb(pool, async (q) => {
      await q(
        `INSERT INTO email_events (kind, to_email, status, provider_id) VALUES ($1, $2, $3, $4)`,
        [kind, toEmail, status, providerId ?? null],
      );
    });
  } catch {
    // never fail the send path on logging
  }
}

export async function revokeBaSessions(pool: Pool, actorUserId: string, targetUserId: string) {
  return withAdminDb(pool, async (q) => {
    await q(`DELETE FROM auth_session WHERE user_id = $1`, [targetUserId]);
    await writeAudit(q, actorUserId, 'user.sessions.revoke', 'user', targetUserId, {});
    return { ok: true as const };
  });
}

export async function getDiagnostics(
  pool: Pool,
  env: {
    ENVIRONMENT?: string;
    ENABLE_ACCOUNTS?: string;
    VERSION?: string;
    RESEND_API_KEY?: string;
  },
) {
  return withAdminDb(pool, async (q) => {
    const tables = (
      await q(`
        SELECT c.relname AS name, c.relrowsecurity AS rls, c.relforcerowsecurity AS force
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY 1
      `)
    ).rows;
    const forceCount = tables.filter((t) => t.rls && t.force).length;
    let encoreAppAuthDenied = false;
    try {
      await q(`SET LOCAL ROLE encore_app`);
      try {
        await q(`SELECT 1 FROM auth_account LIMIT 1`);
      } catch {
        encoreAppAuthDenied = true;
      }
      await q(`RESET ROLE`);
    } catch {
      encoreAppAuthDenied = true;
      try {
        await q(`RESET ROLE`);
      } catch {
        /* ignore */
      }
    }
    return {
      environment: env.ENVIRONMENT ?? 'unknown',
      version: env.VERSION ?? '0.0.0',
      accountsEnabled: env.ENABLE_ACCOUNTS === 'true' || env.ENABLE_ACCOUNTS === '1',
      resendConfigured: Boolean(env.RESEND_API_KEY),
      forceRlsTables: forceCount,
      tableCount: tables.length,
      encoreAppAuthDenied,
      poolOk: true,
    };
  });
}
