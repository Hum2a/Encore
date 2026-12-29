import { Pool, neonConfig } from '@neondatabase/serverless';

neonConfig.poolQueryViaFetch = true;

export type QueryFn = (
  text: string,
  params?: unknown[],
) => Promise<{ rows: Record<string, unknown>[] }>;

export function createDbPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

export async function withRls<T>(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  fn: (query: QueryFn) => Promise<T>,
  visitorId?: string | null,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE encore_app');
    await client.query(`SELECT set_config('app.current_session', $1, true)`, [sessionId]);
    await client.query(`SELECT set_config('app.current_user', $1, true)`, [userId ?? '']);
    await client.query(`SELECT set_config('app.current_visitor', $1, true)`, [visitorId ?? '']);
    const query: QueryFn = async (text, params) => {
      const result = await client.query(text, params);
      return { rows: result.rows as Record<string, unknown>[] };
    };
    const value = await fn(query);
    await client.query('COMMIT');
    return value;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function query(
  pool: Pool,
  text: string,
  params?: unknown[],
): Promise<Record<string, unknown>[]> {
  const result = await pool.query(text, params);
  return result.rows as Record<string, unknown>[];
}

/** Bootstrap insert for new sessions (RLS insert policy allows all). */
export async function insertSession(pool: Pool, sessionId: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE encore_app');
    // Required for ON CONFLICT DO UPDATE — sessions_update checks app.current_session.
    await client.query(`SELECT set_config('app.current_session', $1, true)`, [sessionId]);
    await client.query(
      `INSERT INTO sessions (id, last_seen_at) VALUES ($1, now())
       ON CONFLICT (id) DO UPDATE SET last_seen_at = now()
       WHERE sessions.last_seen_at < now() - interval '15 minutes'`,
      [sessionId],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function withAdminDb<T>(pool: Pool, fn: (query: QueryFn) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Owner/service path — no SET ROLE encore_app (cross-tenant staff reads).
    const query: QueryFn = async (text, params) => {
      const result = await client.query(text, params);
      return { rows: result.rows as Record<string, unknown>[] };
    };
    const value = await fn(query);
    await client.query('COMMIT');
    return value;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function touchSession(pool: Pool, sessionId: string): Promise<void> {
  await withRls(pool, sessionId, null, async (q) => {
    await q(
      `UPDATE sessions SET last_seen_at = now()
       WHERE id = $1 AND last_seen_at < now() - interval '15 minutes'`,
      [sessionId],
    );
  });
}
