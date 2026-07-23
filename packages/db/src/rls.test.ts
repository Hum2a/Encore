import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import postgres from 'postgres';
import { describe, expect, it } from 'vitest';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

async function bootPgliteWithPolicies() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: join(pkgRoot, 'migrations') });
  const policies = readFileSync(join(pkgRoot, 'sql', 'rls', 'policies.sql'), 'utf8');
  await client.exec(policies);
  return client;
}

describe('RLS policy catalog', () => {
  it('creates tenant isolation policies on all scoped tables', async () => {
    const client = await bootPgliteWithPolicies();
    const res = await client.query<{ tablename: string; policyname: string }>(
      `SELECT tablename, policyname FROM pg_policies ORDER BY tablename, policyname`,
    );
    const names = res.rows.map((r) => `${r.tablename}:${r.policyname}`);
    expect(names).toContain('plays:plays_tenant');
    expect(names).toContain('sessions:sessions_select');
    expect(names).toContain('streaks:streaks_tenant');
    expect(names).toContain('puzzle_pool:puzzle_pool_read');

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
});
