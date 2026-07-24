import { describe, expect, it, vi } from 'vitest';
import { mergeCatalogueProgress, pickPlayStateWinner } from '@encore/shared';

describe('progress service helpers (shared)', () => {
  it('merges catalogue most-progress rules', () => {
    const merged = mergeCatalogueProgress(
      {
        completed: { a: { completedAt: '2026-01-02T00:00:00.000Z', bestTimeMs: 4000 } },
        bonus: [],
      },
      {
        completed: { a: { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 2000 } },
        bonus: [{ token: 'x', difficulty: 'easy', createdAt: '2026-01-01T00:00:00.000Z' }],
      },
    );
    expect(merged.completed.a?.bestTimeMs).toBe(2000);
    expect(merged.bonus).toHaveLength(1);
  });

  it('picks play-state by score then recency', () => {
    expect(
      pickPlayStateWinner(
        { progressScore: 2, updatedAt: '2026-01-02T00:00:00.000Z', payload: {} },
        { progressScore: 2, updatedAt: '2026-01-03T00:00:00.000Z', payload: {} },
      ),
    ).toBe('b');
  });
});

vi.mock('../db/client.js', () => {
  const store = {
    catalogue: new Map<string, unknown>(),
    plays: new Map<string, { payload: unknown; progress_score: number; updated_at: string }>(),
  };
  return {
    withAdminDb: async (_pool: unknown, fn: (q: typeof query) => Promise<unknown>) => {
      async function query(sql: string, params: unknown[] = []) {
        if (sql.includes('FROM user_catalogue_progress') && sql.includes('SELECT progress')) {
          const key = `${params[0]}:${params[1]}:${params[2]}`;
          const progress = store.catalogue.get(key);
          return { rows: progress ? [{ progress }] : [] };
        }
        if (sql.includes('INSERT INTO user_catalogue_progress')) {
          const key = `${params[0]}:${params[1]}:${params[2]}`;
          const progress = JSON.parse(String(params[3]));
          store.catalogue.set(key, progress);
          return {
            rows: [{ progress, updated_at: new Date().toISOString() }],
          };
        }
        if (sql.includes('FROM user_play_states') && sql.includes('SELECT payload')) {
          const key = `${params[0]}:${params[1]}`;
          const row = store.plays.get(key);
          return { rows: row ? [row] : [] };
        }
        if (sql.includes('INSERT INTO user_play_states')) {
          const key = `${params[0]}:${params[1]}`;
          const row = {
            payload: JSON.parse(String(params[2])),
            progress_score: Number(params[3]),
            updated_at: new Date().toISOString(),
          };
          store.plays.set(key, row);
          return { rows: [row] };
        }
        if (sql.includes('DELETE FROM user_catalogue_progress')) {
          const uid = String(params[0]);
          let n = 0;
          for (const k of [...store.catalogue.keys()]) {
            if (k.startsWith(`${uid}:`)) {
              store.catalogue.delete(k);
              n += 1;
            }
          }
          return { rows: Array.from({ length: n }, () => ({ id: 'x' })) };
        }
        if (sql.includes('DELETE FROM user_play_states')) {
          const key = `${params[0]}:${params[1]}`;
          const had = store.plays.delete(key);
          return { rows: had ? [{ id: 'x' }] : [] };
        }
        if (sql.includes('FROM user_catalogue_progress WHERE user_id')) {
          const uid = String(params[0]);
          const rows = [];
          for (const [k, progress] of store.catalogue) {
            if (!k.startsWith(`${uid}:`)) continue;
            const [, gameId, catalogVersion] = k.split(':');
            rows.push({
              game_id: gameId,
              catalog_version: catalogVersion,
              progress,
              updated_at: new Date().toISOString(),
            });
          }
          return { rows };
        }
        if (sql.includes('FROM user_play_states WHERE user_id')) {
          return { rows: [] };
        }
        return { rows: [] };
      }
      return fn(query);
    },
  };
});

describe('progress service upsert/reset', () => {
  it('merges catalogue upserts and reset clears catalogue only', async () => {
    const { upsertCatalogueProgress, resetCatalogueProgress, getProgressSnapshot } =
      await import('./progress.js');
    const pool = {} as never;
    const userId = '11111111-1111-4111-8111-111111111111';
    await upsertCatalogueProgress(pool, userId, 'stitch', 'stitch-v2', {
      completed: { t1: { completedAt: '2026-01-02T00:00:00.000Z', bestTimeMs: 5000 } },
      bonus: [],
    });
    const second = await upsertCatalogueProgress(pool, userId, 'stitch', 'stitch-v2', {
      completed: { t1: { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 2000 } },
      bonus: [],
    });
    expect(second.progress.completed.t1?.bestTimeMs).toBe(2000);
    const deleted = await resetCatalogueProgress(pool, userId);
    expect(deleted).toBe(1);
    const snap = await getProgressSnapshot(pool, userId);
    expect(snap.catalogue).toHaveLength(0);
  });

  it('deletes a single play-state row', async () => {
    const { upsertPlayState, deletePlayState, getProgressSnapshot } = await import('./progress.js');
    const pool = {} as never;
    const userId = '11111111-1111-4111-8111-111111111111';
    await upsertPlayState(
      pool,
      userId,
      'stitch:daily',
      { puzzle: {}, playState: { path: [1] }, difficulty: 'easy', elapsedMs: 10 },
      1,
    );
    expect(await deletePlayState(pool, userId, 'stitch:daily')).toBe(true);
    expect(await deletePlayState(pool, userId, 'stitch:daily')).toBe(false);
    const snap = await getProgressSnapshot(pool, userId);
    expect(snap.playStates).toHaveLength(0);
  });
});
