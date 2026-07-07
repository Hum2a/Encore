import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

async function bootIsolatedDb() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: join(root, 'migrations') });
  const policies = readFileSync(join(root, 'sql', 'rls', 'policies.sql'), 'utf8');
  await client.exec(policies);
  return { client, db };
}

async function withIdentity(
  client: PGlite,
  sessionId: string,
  fn: () => Promise<void>,
  userId?: string,
) {
  await client.exec('BEGIN');
  await client.query(`SELECT set_config('app.current_session', '${sessionId}', true)`);
  await client.query(`SELECT set_config('app.current_user', '${userId ?? ''}', true)`);
  try {
    await fn();
    await client.exec('COMMIT');
  } catch (err) {
    await client.exec('ROLLBACK');
    throw err;
  }
}

describe('RLS isolation', () => {
  it('blocks cross-tenant play reads', async () => {
    const { client } = await bootIsolatedDb();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    await client.exec('BEGIN');
    await client.query(`INSERT INTO sessions (id) VALUES ('${sessionA}'), ('${sessionB}')`);
    await client.exec('COMMIT');

    await withIdentity(client, sessionA, async () => {
      await client.query(`
        INSERT INTO plays (id, session_id, game_id, mode, difficulty, seed, status)
        VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '${sessionA}', 'stub', 'daily', 'medium', 'seed-a', 'completed')
      `);
    });

    await withIdentity(client, sessionB, async () => {
      const res = await client.query(
        `SELECT id FROM plays WHERE id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'`,
      );
      expect(res.rows).toHaveLength(0);
    });

    await withIdentity(client, sessionA, async () => {
      const res = await client.query(
        `SELECT id FROM plays WHERE id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'`,
      );
      expect(res.rows).toHaveLength(1);
    });

    await client.close();
  });

  it('blocks cross-tenant play writes', async () => {
    const { client } = await bootIsolatedDb();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    await client.exec('BEGIN');
    await client.query(`INSERT INTO sessions (id) VALUES ('${sessionA}'), ('${sessionB}')`);
    await client.exec('COMMIT');

    await withIdentity(client, sessionA, async () => {
      await client.query(`
        INSERT INTO plays (id, session_id, game_id, mode, difficulty, seed)
        VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '${sessionA}', 'stub', 'daily', 'medium', 'seed-a')
      `);
    });

    await expect(
      withIdentity(client, sessionB, async () => {
        await client.query(`
          UPDATE plays SET status = 'failed' WHERE id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
        `);
      }),
    ).rejects.toThrow();

    await client.close();
  });

  it('allows reference reads when session is set', async () => {
    const { client } = await bootIsolatedDb();
    const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    await client.exec('BEGIN');
    await client.query(`INSERT INTO sessions (id) VALUES ('${sessionA}')`);
    await client.query(`
      INSERT INTO daily_index (game_id, date, difficulty, seed)
      VALUES ('stub', '2026-07-07', 'medium', 'stub:daily:2026-07-07:medium')
    `);
    await client.exec('COMMIT');

    await withIdentity(client, sessionA, async () => {
      const res = await client.query(`SELECT game_id FROM daily_index LIMIT 1`);
      expect(res.rows.length).toBeGreaterThan(0);
    });

    await client.close();
  });
});
