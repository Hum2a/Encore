import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

/** Package root (`packages/db`), from both `src/` (tests) and `dist/` (built). */
const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Test-only (Node): an in-memory Postgres with every migration and
 * `sql/rls/policies.sql` applied, as `npm run db:migrate` would. Import from
 * `@encore/db/testing`; never from Worker code.
 */
export async function bootTestDatabase(): Promise<PGlite> {
  const client = new PGlite();
  await migrate(drizzle(client), { migrationsFolder: join(pkgRoot, 'migrations') });
  await client.exec(readFileSync(join(pkgRoot, 'sql', 'rls', 'policies.sql'), 'utf8'));
  return client;
}

/**
 * Runs `fn` the way `withRls` does: `SET LOCAL ROLE encore_app` with the
 * session and user GUCs, committing on success.
 */
export async function asEncoreApp<T>(
  client: PGlite,
  sessionId: string,
  userId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  await client.exec('BEGIN');
  try {
    await client.exec('SET LOCAL ROLE encore_app');
    await client.query(`SELECT set_config('app.current_session', $1, true)`, [sessionId]);
    await client.query(`SELECT set_config('app.current_user', $1, true)`, [userId ?? '']);
    const value = await fn();
    await client.exec('COMMIT');
    return value;
  } catch (error) {
    await client.exec('ROLLBACK');
    throw error;
  }
}
