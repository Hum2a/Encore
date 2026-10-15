import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import postgres from 'postgres';
import { describe, expect, it } from 'vitest';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_TABLES = [
  'users',
  'sessions',
  'plays',
  'streaks',
  'puzzle_pool',
  'daily_index',
  'glyph_daily_overrides',
  'auth_session',
  'auth_account',
  'auth_verification',
  'admin_audit',
  'email_events',
  'contact_submissions',
  'contact_notify_emails',
  'auth_login_attempts',
  'two_factor',
  'passkey',
  'analytics_visitors',
  'analytics_devices',
  'analytics_events',
  'analytics_play_paths',
  'analytics_daily_rollups',
  'analytics_bot_rejects',
  'analytics_alert_state',
  'leaderboard_profiles',
  'leaderboard_daily',
  'leaderboard_streaks',
  'leaderboard_catalogue',
  'leaderboard_catalogue_stats',
  'friendships',
  'billing_customers',
  'subscriptions',
  'stripe_webhook_events',
  'user_catalogue_progress',
  'user_play_states',
  'battle_results',
  'leaderboard_battle_daily',
  'leaderboard_battle_season',
  'battle_daily_stats',
  'summit_daily_overrides',
  'user_badges',
  'summit_pool_drafts',
] as const;

async function bootPgliteWithPolicies() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: join(pkgRoot, 'migrations') });
  const policies = readFileSync(join(pkgRoot, 'sql', 'rls', 'policies.sql'), 'utf8');
  await client.exec(policies);
  return client;
}

async function asEncoreApp(
  client: PGlite,
  sessionId: string,
  fn: () => Promise<void>,
  userId = '',
) {
  await client.exec('BEGIN');
  try {
    await client.exec(`SET LOCAL ROLE encore_app`);
    await client.query(`SELECT set_config('app.current_session', $1, true)`, [sessionId]);
    await client.query(`SELECT set_config('app.current_user', $1, true)`, [userId]);
    await fn();
    await client.exec('COMMIT');
  } catch (err) {
    await client.exec('ROLLBACK');
    throw err;
  }
}

describe('RLS policy catalog', () => {
  it('FORCE RLS on every public table and expected policies exist', async () => {
    const client = await bootPgliteWithPolicies();

    const force = await client.query<{ relname: string; rls: boolean; force: boolean }>(`
      SELECT c.relname,
             c.relrowsecurity AS rls,
             c.relforcerowsecurity AS force
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
      ORDER BY c.relname
    `);
    const byName = new Map(force.rows.map((r) => [r.relname, r]));
    for (const table of EXPECTED_TABLES) {
      const row = byName.get(table);
      expect(row, `missing table ${table}`).toBeTruthy();
      expect(row?.rls, `${table} RLS enabled`).toBe(true);
      expect(row?.force, `${table} FORCE RLS`).toBe(true);
    }

    const res = await client.query<{ tablename: string; policyname: string }>(
      `SELECT tablename, policyname FROM pg_policies ORDER BY tablename, policyname`,
    );
    const names = res.rows.map((r) => `${r.tablename}:${r.policyname}`);
    expect(names).toContain('plays:plays_tenant');
    expect(names).toContain('sessions:sessions_select');
    expect(names).toContain('streaks:streaks_tenant');
    expect(names).toContain('puzzle_pool:puzzle_pool_read');
    expect(names).toContain('glyph_daily_overrides:glyph_daily_overrides_read');
    expect(names).toContain('glyph_daily_overrides:glyph_daily_overrides_service');
    expect(names).toContain('users:users_update');
    expect(names).toContain('auth_account:auth_account_deny_app');
    expect(names).toContain('auth_session:auth_session_deny_app');
    expect(names).toContain('auth_verification:auth_verification_deny_app');
    expect(names).toContain('leaderboard_profiles:leaderboard_profiles_select');
    expect(names).toContain('leaderboard_daily:leaderboard_daily_select');
    expect(names).toContain('leaderboard_catalogue:leaderboard_catalogue_select');
    expect(names).toContain('leaderboard_catalogue_stats:leaderboard_catalogue_stats_select');
    expect(names).toContain('friendships:friendships_tenant');
    expect(names).toContain('contact_submissions:contact_submissions_deny_app');
    expect(names).toContain('contact_notify_emails:contact_notify_emails_deny_app');
    expect(names).toContain('battle_results:battle_results_select');
    expect(names).toContain('battle_results:battle_results_insert');
    expect(names).toContain('leaderboard_battle_daily:leaderboard_battle_daily_select');
    expect(names).toContain('leaderboard_battle_season:leaderboard_battle_season_write');
    expect(names).toContain('battle_daily_stats:battle_daily_stats_read');
    expect(names).toContain('summit_daily_overrides:summit_daily_overrides_read');
    expect(names).toContain('summit_daily_overrides:summit_daily_overrides_service');
    expect(names).toContain('user_badges:user_badges_select');
    expect(names).toContain('user_badges:user_badges_insert');

    await client.close();
  });

  it('blocks encore_app from reading or inserting contact tables', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    await client.exec(`INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid)`);
    await client.exec(`
      INSERT INTO contact_submissions (ticket_number, kind, email, subject, body)
      VALUES ('ENQ-TEST01', 'enquiry', 'a@example.com', 'Hi', 'Body')
    `);

    await asEncoreApp(client, sessionA, async () => {
      await expect(client.query(`SELECT * FROM contact_submissions`)).rejects.toThrow();
      await expect(client.query(`SELECT * FROM contact_notify_emails`)).rejects.toThrow();
      await expect(
        client.exec(`
          INSERT INTO contact_submissions (ticket_number, kind, email, subject, body)
          VALUES ('ENQ-HACK01', 'enquiry', 'x@example.com', 'x', 'x')
        `),
      ).rejects.toThrow();
    });

    const owner = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM contact_submissions WHERE ticket_number = 'ENQ-TEST01'`,
    );
    expect(owner.rows[0]?.n).toBe(1);

    await client.close();
  });

  it('role trigger blocks elevation without allow_role_change', async () => {
    const client = await bootPgliteWithPolicies();

    await client.exec(`
      INSERT INTO users (id, email, name, role)
      VALUES ('11111111-1111-4111-8111-111111111111', 'role-test@example.com', '', 'user')
    `);
    await expect(
      client.exec(`
        UPDATE users SET role = 'admin'
        WHERE id = '11111111-1111-4111-8111-111111111111'
      `),
    ).rejects.toThrow(/allow_role_change/);

    await client.exec(`SELECT set_config('app.allow_role_change', 'on', false)`);
    await client.exec(`
      UPDATE users SET role = 'admin'
      WHERE id = '11111111-1111-4111-8111-111111111111'
    `);
    const elevated = await client.query<{ role: string }>(
      `SELECT role FROM users WHERE id = '11111111-1111-4111-8111-111111111111'`,
    );
    expect(elevated.rows[0]?.role).toBe('admin');

    await client.close();
  });

  it('beta trigger blocks is_beta_tester without allow_beta_change', async () => {
    const client = await bootPgliteWithPolicies();

    await client.exec(`
      INSERT INTO users (id, email, name, role)
      VALUES ('22222222-2222-4222-8222-222222222222', 'beta-test@example.com', '', 'user')
    `);
    await expect(
      client.exec(`
        UPDATE users SET is_beta_tester = true
        WHERE id = '22222222-2222-4222-8222-222222222222'
      `),
    ).rejects.toThrow(/allow_beta_change/);

    await client.exec(`SELECT set_config('app.allow_beta_change', 'on', false)`);
    await client.exec(`
      UPDATE users SET is_beta_tester = true
      WHERE id = '22222222-2222-4222-8222-222222222222'
    `);
    const granted = await client.query<{ is_beta_tester: boolean }>(
      `SELECT is_beta_tester FROM users WHERE id = '22222222-2222-4222-8222-222222222222'`,
    );
    expect(granted.rows[0]?.is_beta_tester).toBe(true);

    await client.close();
  });
});

describe('RLS isolation (PGlite / encore_app)', () => {
  it('blocks cross-tenant play reads and writes', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const playId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    await client.exec(`
      INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid), ('${sessionB}'::uuid)
    `);

    await asEncoreApp(client, sessionA, async () => {
      await client.exec(`
        INSERT INTO plays (id, session_id, game_id, mode, difficulty, seed, status)
        VALUES ('${playId}'::uuid, '${sessionA}'::uuid, 'stub', 'daily', 'medium', 'seed-a', 'completed')
      `);
    });

    await asEncoreApp(client, sessionB, async () => {
      const rows = await client.query(`SELECT id FROM plays WHERE id = '${playId}'::uuid`);
      expect(rows.rows).toHaveLength(0);
      const updated = await client.query(
        `UPDATE plays SET status = 'failed' WHERE id = '${playId}'::uuid RETURNING id`,
      );
      expect(updated.rows).toHaveLength(0);
    });

    await asEncoreApp(client, sessionA, async () => {
      const rows = await client.query(`SELECT id FROM plays WHERE id = '${playId}'::uuid`);
      expect(rows.rows).toHaveLength(1);
    });

    await client.close();
  });

  it('lets encore_app read glyph_daily_overrides but not write them', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    await client.exec(`INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid)`);
    await client.exec(`
      INSERT INTO glyph_daily_overrides (game_id, play_date, difficulty, answers, encoded)
      VALUES ('glyph', '2026-09-19', 'easy', ARRAY['CRANE'], 'G2|5|1|6|2|CRANE')
    `);

    await asEncoreApp(client, sessionA, async () => {
      const rows = await client.query(
        `SELECT encoded FROM glyph_daily_overrides WHERE game_id = 'glyph'`,
      );
      expect(rows.rows).toHaveLength(1);
      await expect(
        client.exec(`
          INSERT INTO glyph_daily_overrides (game_id, play_date, difficulty, answers, encoded)
          VALUES ('glyph', '2026-09-20', 'easy', ARRAY['SLATE'], 'G2|5|1|6|2|SLATE')
        `),
      ).rejects.toThrow();
    });

    await client.close();
  });

  it('lets encore_app read summit_daily_overrides but not write them', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    await client.exec(`INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid)`);
    await client.exec(`
      INSERT INTO summit_daily_overrides (game_id, play_date, encoded, note)
      VALUES ('summit', '2026-11-03', 'S1|x', 'swap a weak team')
    `);

    await asEncoreApp(client, sessionA, async () => {
      const rows = await client.query(
        `SELECT encoded FROM summit_daily_overrides WHERE game_id = 'summit'`,
      );
      expect(rows.rows).toHaveLength(1);
      await expect(
        client.exec(`
          INSERT INTO summit_daily_overrides (game_id, play_date, encoded)
          VALUES ('summit', '2026-11-04', 'S1|y')
        `),
      ).rejects.toThrow();
    });

    await client.close();
  });

  it('denies encore_app access to auth_* secrets', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const userId = '11111111-1111-4111-8111-111111111111';

    await client.exec(`
      INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid);
      INSERT INTO users (id, email, name, role)
      VALUES ('${userId}'::uuid, 'auth-deny@example.com', '', 'user');
      INSERT INTO auth_account (id, account_id, provider_id, user_id, password)
      VALUES (
        '22222222-2222-4222-8222-222222222222',
        'auth-deny@example.com',
        'credential',
        '${userId}'::uuid,
        'hash-secret'
      );
      INSERT INTO auth_session (id, expires_at, token, user_id)
      VALUES (
        '33333333-3333-4333-8333-333333333333',
        now() + interval '1 day',
        'session-token-secret',
        '${userId}'::uuid
      );
      INSERT INTO auth_verification (id, identifier, value, expires_at)
      VALUES (
        '44444444-4444-4444-8444-444444444444',
        'auth-deny@example.com',
        'verify-token-secret',
        now() + interval '1 hour'
      );
    `);

    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await expect(client.query(`SELECT password FROM auth_account`)).rejects.toThrow();
        await expect(client.query(`SELECT token FROM auth_session`)).rejects.toThrow();
        await expect(client.query(`SELECT value FROM auth_verification`)).rejects.toThrow();
      },
      userId,
    );

    // Owner path still reads secrets (Better Auth).
    const owner = await client.query<{ password: string }>(
      `SELECT password FROM auth_account WHERE user_id = '${userId}'::uuid`,
    );
    expect(owner.rows[0]?.password).toBe('hash-secret');

    await client.close();
  });

  it('prevents encore_app from updating another user', async () => {
    const client = await bootPgliteWithPolicies();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '55555555-5555-4555-8555-555555555555';

    await client.exec(`
      INSERT INTO sessions (id) VALUES ('${sessionA}'::uuid);
      INSERT INTO users (id, email, name, role) VALUES
        ('${userA}'::uuid, 'a@example.com', 'A', 'user'),
        ('${userB}'::uuid, 'b@example.com', 'B', 'user');
    `);

    await asEncoreApp(
      client,
      sessionA,
      async () => {
        const updated = await client.query(
          `UPDATE users SET name = 'hacked' WHERE id = '${userB}'::uuid RETURNING id`,
        );
        expect(updated.rows).toHaveLength(0);

        await expect(
          client.exec(`UPDATE users SET role = 'admin' WHERE id = '${userA}'::uuid`),
        ).rejects.toThrow(/allow_role_change/);
      },
      userA,
    );

    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await expect(
          client.exec(`UPDATE users SET is_beta_tester = true WHERE id = '${userA}'::uuid`),
        ).rejects.toThrow(/allow_beta_change/);
      },
      userA,
    );

    const names = await client.query<{ name: string }>(
      `SELECT name FROM users WHERE id = '${userB}'::uuid`,
    );
    expect(names.rows[0]?.name).toBe('B');

    await client.close();
  });
});

const databaseUrl = process.env.DATABASE_URL?.trim();

describe.skipIf(!databaseUrl)('RLS isolation (DATABASE_URL)', () => {
  async function withIdentity<T>(
    sql: postgres.Sql,
    sessionId: string,
    fn: (tx: postgres.Sql) => Promise<T>,
    userId?: string,
  ): Promise<T> {
    return sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE encore_app`);
      await tx.unsafe(`SELECT set_config('app.current_session', '${sessionId}', true)`);
      await tx.unsafe(`SELECT set_config('app.current_user', '${userId ?? ''}', true)`);
      return fn(tx);
    }) as Promise<T>;
  }

  it('blocks cross-tenant play reads', async () => {
    const sql = postgres(databaseUrl!, { max: 1 });
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const playId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    try {
      await sql`INSERT INTO sessions (id) VALUES (${sessionA}::uuid), (${sessionB}::uuid) ON CONFLICT DO NOTHING`;

      await withIdentity(sql, sessionA, async (tx) => {
        await tx`
          INSERT INTO plays (id, session_id, game_id, mode, difficulty, seed, status)
          VALUES (${playId}::uuid, ${sessionA}::uuid, 'stub', 'daily', 'medium', 'seed-a', 'completed')
          ON CONFLICT DO NOTHING
        `;
      });

      await withIdentity(sql, sessionB, async (tx) => {
        const rows = await tx`SELECT id FROM plays WHERE id = ${playId}::uuid`;
        expect(rows).toHaveLength(0);
      });

      await withIdentity(sql, sessionA, async (tx) => {
        const rows = await tx`SELECT id FROM plays WHERE id = ${playId}::uuid`;
        expect(rows).toHaveLength(1);
      });
    } finally {
      await sql`DELETE FROM plays WHERE id = ${playId}::uuid`;
      await sql`DELETE FROM sessions WHERE id IN (${sessionA}::uuid, ${sessionB}::uuid)`;
      await sql.end();
    }
  });

  it('blocks cross-tenant play writes', async () => {
    const sql = postgres(databaseUrl!, { max: 1 });
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const playId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

    try {
      await sql`INSERT INTO sessions (id) VALUES (${sessionA}::uuid), (${sessionB}::uuid) ON CONFLICT DO NOTHING`;

      await withIdentity(sql, sessionA, async (tx) => {
        await tx`
          INSERT INTO plays (id, session_id, game_id, mode, difficulty, seed)
          VALUES (${playId}::uuid, ${sessionA}::uuid, 'stub', 'daily', 'medium', 'seed-a')
          ON CONFLICT DO NOTHING
        `;
      });

      await withIdentity(sql, sessionB, async (tx) => {
        const updated = await tx`
          UPDATE plays SET status = 'failed' WHERE id = ${playId}::uuid
          RETURNING id
        `;
        expect(updated).toHaveLength(0);
      });
    } finally {
      await sql`DELETE FROM plays WHERE id = ${playId}::uuid`;
      await sql`DELETE FROM sessions WHERE id IN (${sessionA}::uuid, ${sessionB}::uuid)`;
      await sql.end();
    }
  });

  it('denies encore_app SELECT on auth_account', async () => {
    const sql = postgres(databaseUrl!, { max: 1 });
    const sessionA = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    try {
      await sql`INSERT INTO sessions (id) VALUES (${sessionA}::uuid) ON CONFLICT DO NOTHING`;
      let denied = false;
      try {
        const rows = await withIdentity(sql, sessionA, async (tx) => {
          return tx`SELECT password FROM auth_account LIMIT 1`;
        });
        // RLS restrictive deny → zero rows; REVOKE → throws (caught below).
        expect(rows).toHaveLength(0);
        denied = true;
      } catch {
        denied = true;
      }
      expect(denied).toBe(true);
    } finally {
      await sql`DELETE FROM sessions WHERE id = ${sessionA}::uuid`;
      await sql.end();
    }
  });
});

describe('Summit battle tables (PGlite / encore_app)', () => {
  /** Runs `sql` expecting a denial, inside a savepoint so the transaction stays usable. */
  async function expectDenied(client: PGlite, sql: string) {
    await client.exec('SAVEPOINT denied');
    await expect(client.exec(sql)).rejects.toThrow();
    await client.exec('ROLLBACK TO SAVEPOINT denied');
  }
  const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const userA = '11111111-1111-4111-8111-111111111111';
  const userB = '22222222-2222-4222-8222-222222222222';
  const playA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const playB = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  async function seed() {
    const client = await bootPgliteWithPolicies();
    await client.exec(`
      INSERT INTO users (id, email, name, role) VALUES
        ('${userA}', 'a@example.com', '', 'user'),
        ('${userB}', 'b@example.com', '', 'user');
      INSERT INTO sessions (id, user_id) VALUES ('${sessionA}', '${userA}'), ('${sessionB}', '${userB}');
      INSERT INTO plays (id, session_id, user_id, game_id, mode, difficulty, seed, status, date) VALUES
        ('${playA}', '${sessionA}', '${userA}', 'summit', 'daily', 'medium', 's', 'completed', '2026-11-02'),
        ('${playB}', '${sessionB}', '${userB}', 'summit', 'daily', 'medium', 's', 'failed', '2026-11-02');
      INSERT INTO leaderboard_profiles (user_id, display_name, opt_in) VALUES
        ('${userA}', 'Ash', true),
        ('${userB}', 'Gary', false);
    `);
    return client;
  }

  const insertResult = (play: string, session: string, user: string, score: number) => `
    INSERT INTO battle_results (play_id, session_id, user_id, game_id, challenge_version, date, mode,
      outcome, mons_left, hp_permille, turns, red_kos, score, score_v, lead_set_id, team_set_ids, journal,
      engine_version)
    VALUES ('${play}', '${session}', '${user}', 'summit', 1, '2026-11-02', 'daily', 'won', 3,
      410, 19, 6, ${score}, 1, 'snorlax', ARRAY['snorlax','gengar'], '{}'::jsonb, '@pkmn/sim@0.10.11')`;

  it('keeps battle results to their own session and makes them final', async () => {
    const client = await seed();
    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await client.exec(insertResult(playA, sessionA, userA, 736));
        // Results are final: the play role cannot change them.
        await expectDenied(
          client,
          `UPDATE battle_results SET score = 1000 WHERE play_id = '${playA}'`,
        );
      },
      userA,
    );
    await asEncoreApp(
      client,
      sessionB,
      async () => {
        const rows = await client.query(`SELECT play_id FROM battle_results`);
        expect(rows.rows).toHaveLength(0);
        // Cannot write a result for another session.
        await expectDenied(client, insertResult(playB, sessionA, userB, 900));
      },
      userB,
    );
    await client.close();
  });

  it('keeps badges to their owner: insert own, read own, never edit', async () => {
    const client = await seed();
    const badge = (user: string, id: string) =>
      `INSERT INTO user_badges (user_id, badge_id, game_id) VALUES ('${user}', '${id}', 'summit')`;
    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await client.exec(badge(userA, 'first-win'));
        await expectDenied(client, badge(userB, 'first-win'));
        await expectDenied(
          client,
          `UPDATE user_badges SET earned_at = now() WHERE user_id = '${userA}'`,
        );
        await expectDenied(client, `DELETE FROM user_badges WHERE user_id = '${userA}'`);
        const own = await client.query(`SELECT badge_id FROM user_badges`);
        expect(own.rows).toEqual([{ badge_id: 'first-win' }]);
      },
      userA,
    );
    await asEncoreApp(
      client,
      sessionB,
      async () => {
        const rows = await client.query(`SELECT badge_id FROM user_badges`);
        expect(rows.rows).toHaveLength(0);
      },
      userB,
    );
    await client.close();
  });

  it('counts an official battle into day stats once, only via the function', async () => {
    const client = await seed();
    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await client.exec(insertResult(playA, sessionA, userA, 736));
        await expectDenied(
          client,
          `INSERT INTO battle_daily_stats (game_id, date) VALUES ('summit', '2026-11-02')`,
        );
        await client.query(`SELECT record_battle_daily_stats($1)`, [playA]);
        await client.query(`SELECT record_battle_daily_stats($1)`, [playA]);
      },
      userA,
    );
    // Another session cannot count someone else's battle.
    await asEncoreApp(
      client,
      sessionB,
      async () => {
        await client.query(`SELECT record_battle_daily_stats($1)`, [playA]);
        const stats = await client.query<{
          plays: number;
          wins: number;
          score_buckets: number[];
          lead_histogram: Record<string, number>;
          lead_wins: Record<string, number>;
          turns_total: string;
        }>(
          `SELECT plays, wins, score_buckets, lead_histogram, lead_wins, turns_total FROM battle_daily_stats`,
        );
        expect(stats.rows).toHaveLength(1);
        expect(stats.rows[0]).toMatchObject({
          plays: 1,
          wins: 1,
          lead_histogram: { snorlax: 1 },
          lead_wins: { snorlax: 1 },
        });
        expect(Number(stats.rows[0]!.turns_total)).toBe(19);
        expect(stats.rows[0]!.score_buckets[14]).toBe(1);
      },
      userB,
    );
    await client.close();
  });

  it('shows opted-in, non-hidden battle entries and lets only opted-in users write', async () => {
    const client = await seed();
    await asEncoreApp(
      client,
      sessionA,
      async () => {
        await client.exec(`
          INSERT INTO leaderboard_battle_daily (game_id, date, user_id, score, turns, mons_left,
            hp_permille, red_kos, outcome, play_id, completed_at)
          VALUES ('summit', '2026-11-02', '${userA}', 736, 19, 3, 410, 6, 'won', '${playA}', now())
        `);
        await client.exec(`
          INSERT INTO leaderboard_battle_season (game_id, month, user_id, points, days_played, wins)
          VALUES ('summit', '2026-11', '${userA}', 736, 1, 1)
        `);
      },
      userA,
    );
    await asEncoreApp(
      client,
      sessionB,
      async () => {
        // Gary has not opted in, so he cannot place himself on the board.
        await expectDenied(
          client,
          `
            INSERT INTO leaderboard_battle_daily (game_id, date, user_id, score, turns, mons_left,
              hp_permille, red_kos, outcome, play_id, completed_at)
            VALUES ('summit', '2026-11-02', '${userB}', 100, 9, 0, 0, 2, 'lost', '${playB}', now())
          `,
        );
        // Nor write someone else's entry.
        const touched = await client.query(
          `UPDATE leaderboard_battle_daily SET score = 0 WHERE user_id = '${userA}' RETURNING score`,
        );
        expect(touched.rows).toHaveLength(0);
        const visible = await client.query(`SELECT user_id FROM leaderboard_battle_daily`);
        expect(visible.rows).toHaveLength(1);
      },
      userB,
    );
    // Staff hide (owner path) removes the entry from everyone else's view.
    await client.exec(
      `UPDATE leaderboard_battle_daily SET hidden = true WHERE user_id = '${userA}'`,
    );
    await asEncoreApp(
      client,
      sessionB,
      async () => {
        const visible = await client.query(`SELECT user_id FROM leaderboard_battle_daily`);
        expect(visible.rows).toHaveLength(0);
      },
      userB,
    );
    await client.close();
  });
});
