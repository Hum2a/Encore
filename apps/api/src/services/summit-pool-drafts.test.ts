import { readFileSync } from 'node:fs';
import type { Pool } from '@neondatabase/serverless';
import { bootTestDatabase, asEncoreApp } from '@encore/db/testing';
import { inspectPoolDraft } from '@encore/game-summit/pool-draft';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkPoolDraft,
  getPoolDraft,
  listPoolDrafts,
  savePoolDraft,
  submitPoolDraft,
} from './summit-pool-drafts.js';

const actor = '11111111-1111-4111-8111-111111111111';
const source = readFileSync(
  new URL('../../../../packages/game-summit/content/pools/gen3-classic.txt', import.meta.url),
  'utf8',
);
const published = inspectPoolDraft(source);
const nextSource = source.replace(
  /(\bversion:\s*)\d+/,
  `$1${published.version + 1}`,
);

describe('shared Summit pool drafts', () => {
  let db: Awaited<ReturnType<typeof bootTestDatabase>>;
  let pool: Pool;
  beforeAll(async () => {
    db = await bootTestDatabase();
    await db.query(
      `INSERT INTO users (id, email, name) VALUES ($1, 'draft-staff@example.test', 'Staff')`,
      [actor],
    );
    pool = {
      connect: async () => ({
        query: (text: string, params?: unknown[]) => db.query(text, params),
        release() {},
      }),
    } as unknown as Pool;
  }, 30_000);
  afterAll(async () => {
    await db?.close();
  });

  it('rejects a frozen version, malformed sets and oversized sources before saving', () => {
    expect(nextSource).not.toBe(source);
    expect(() => checkPoolDraft({ source })).toThrow('frozen');
    expect(() =>
      checkPoolDraft({
        source: source.replace(/(\bversion:\s*)\d+/, `$1${published.version}`),
      }),
    ).toThrow('frozen');
    expect(() => checkPoolDraft({ source: 'not a pool' })).toThrow();
    expect(() => checkPoolDraft({ source: 'x'.repeat(200_001) })).toThrow();
    const checked = checkPoolDraft({ source: nextSource });
    expect(checked.count).toBe(published.count);
    expect(checked.version).toBe(published.version + 1);
  });

  it('shares immutable sources and submits once with an audit trail', async () => {
    const saved = await savePoolDraft(pool, actor, {
      source: nextSource,
      note: 'Try a larger rotation',
    });
    expect(saved.status).toBe('draft');
    expect(saved.poolVersion).toBe(published.version + 1);
    expect((await getPoolDraft(pool, saved.id))?.source).toBe(nextSource);
    expect((await listPoolDrafts(pool))[0]).not.toHaveProperty('source');
    const submitted = await submitPoolDraft(pool, actor, saved.id);
    expect(submitted?.status).toBe('review');
    expect(submitted?.submittedAt).not.toBeNull();
    expect((await submitPoolDraft(pool, actor, saved.id))?.submittedAt).toBe(
      submitted?.submittedAt,
    );
    expect((await getPoolDraft(pool, saved.id))?.source).toBe(nextSource);
    const { rows } = await db.query<{ action: string; meta: Record<string, unknown> }>(
      `SELECT action, meta FROM admin_audit WHERE target_id = $1 ORDER BY created_at`,
      [saved.id],
    );
    expect(rows.map((row) => row.action)).toEqual([
      'summit.pool-draft.create',
      'summit.pool-draft.submit',
    ]);
    expect(rows.every((row) => !('source' in row.meta))).toBe(true);
    expect(await submitPoolDraft(pool, actor, '22222222-2222-4222-8222-222222222222')).toBeNull();
  });

  it('never exposes staff drafts to the play role, for signed-in users', async () => {
    await expect(
      asEncoreApp(db, actor, actor, () => db.query('SELECT source FROM summit_pool_drafts')),
    ).rejects.toThrow('permission denied');
    await expect(
      asEncoreApp(db, actor, actor, () =>
        db.query(
          `INSERT INTO summit_pool_drafts (pool_id, pool_version, ruleset, set_count, source) VALUES ('bad', 1, 'gen3', 6, 'bad')`,
        ),
      ),
    ).rejects.toThrow('permission denied');
  });
});
