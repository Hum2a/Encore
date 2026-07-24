import type { Pool } from '@neondatabase/serverless';
import {
  catalogueProgressSchema,
  mergeCatalogueProgress,
  pickPlayStateWinner,
  playStatePayloadSchema,
  PLAY_STATE_MAX_BYTES,
  type CatalogueProgress,
  type ProgressSnapshot,
  type ProgressSyncRequest,
} from '@encore/shared';
import { withAdminDb } from '../db/client.js';

function payloadByteLength(payload: unknown): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

export async function getProgressSnapshot(
  pool: Pool,
  userId: string,
): Promise<ProgressSnapshot> {
  return withAdminDb(pool, async (q) => {
    const cat = await q(
      `SELECT game_id, catalog_version, progress, updated_at
       FROM user_catalogue_progress WHERE user_id = $1`,
      [userId],
    );
    const plays = await q(
      `SELECT storage_key, payload, progress_score, updated_at
       FROM user_play_states WHERE user_id = $1`,
      [userId],
    );
    return {
      catalogue: cat.rows.map((r) => ({
        gameId: String(r.game_id),
        catalogVersion: String(r.catalog_version),
        progress: catalogueProgressSchema.parse(r.progress),
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      })),
      playStates: plays.rows.map((r) => ({
        storageKey: String(r.storage_key),
        payload: playStatePayloadSchema.parse(r.payload),
        progressScore: Number(r.progress_score) || 0,
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      })),
    };
  });
}

export async function upsertCatalogueProgress(
  pool: Pool,
  userId: string,
  gameId: string,
  catalogVersion: string,
  incoming: CatalogueProgress,
): Promise<{ progress: CatalogueProgress; updatedAt: string }> {
  return withAdminDb(pool, async (q) => {
    const existing = await q(
      `SELECT progress FROM user_catalogue_progress
       WHERE user_id = $1 AND game_id = $2 AND catalog_version = $3`,
      [userId, gameId, catalogVersion],
    );
    const base = existing.rows[0]
      ? catalogueProgressSchema.parse(existing.rows[0].progress)
      : { completed: {}, bonus: [] };
    const merged = mergeCatalogueProgress(base, incoming);
    const { rows } = await q(
      `INSERT INTO user_catalogue_progress (user_id, game_id, catalog_version, progress, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, now())
       ON CONFLICT (user_id, game_id, catalog_version) DO UPDATE SET
         progress = EXCLUDED.progress,
         updated_at = now()
       RETURNING progress, updated_at`,
      [userId, gameId, catalogVersion, JSON.stringify(merged)],
    );
    return {
      progress: catalogueProgressSchema.parse(rows[0]!.progress),
      updatedAt: new Date(String(rows[0]!.updated_at)).toISOString(),
    };
  });
}

export async function upsertPlayState(
  pool: Pool,
  userId: string,
  storageKey: string,
  payload: unknown,
  progressScore: number,
  clientUpdatedAt?: string,
): Promise<{ kept: 'incoming' | 'existing'; updatedAt: string; progressScore: number }> {
  const parsed = playStatePayloadSchema.parse(payload);
  if (payloadByteLength(parsed) > PLAY_STATE_MAX_BYTES) {
    throw new Error('Play state payload too large');
  }
  return withAdminDb(pool, async (q) => {
    const existing = await q(
      `SELECT payload, progress_score, updated_at FROM user_play_states
       WHERE user_id = $1 AND storage_key = $2`,
      [userId, storageKey],
    );
    const incoming = {
      payload: parsed,
      progressScore: Math.max(0, Math.floor(progressScore)),
      updatedAt: clientUpdatedAt ?? new Date().toISOString(),
    };
    if (existing.rows[0]) {
      const stored = {
        payload: existing.rows[0].payload,
        progressScore: Number(existing.rows[0].progress_score) || 0,
        updatedAt: new Date(String(existing.rows[0].updated_at)).toISOString(),
      };
      const winner = pickPlayStateWinner(stored, incoming);
      if (winner === 'a') {
        return {
          kept: 'existing',
          updatedAt: stored.updatedAt,
          progressScore: stored.progressScore,
        };
      }
    }
    const { rows } = await q(
      `INSERT INTO user_play_states (user_id, storage_key, payload, progress_score, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, now())
       ON CONFLICT (user_id, storage_key) DO UPDATE SET
         payload = EXCLUDED.payload,
         progress_score = EXCLUDED.progress_score,
         updated_at = now()
       RETURNING progress_score, updated_at`,
      [userId, storageKey, JSON.stringify(parsed), incoming.progressScore],
    );
    return {
      kept: 'incoming',
      updatedAt: new Date(String(rows[0]!.updated_at)).toISOString(),
      progressScore: Number(rows[0]!.progress_score) || 0,
    };
  });
}

export async function deletePlayState(
  pool: Pool,
  userId: string,
  storageKey: string,
): Promise<boolean> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `DELETE FROM user_play_states WHERE user_id = $1 AND storage_key = $2 RETURNING id`,
      [userId, storageKey],
    );
    return rows.length > 0;
  });
}

export async function syncProgress(
  pool: Pool,
  userId: string,
  body: ProgressSyncRequest,
): Promise<ProgressSnapshot> {
  for (const entry of body.catalogue) {
    await upsertCatalogueProgress(
      pool,
      userId,
      entry.gameId,
      entry.catalogVersion,
      entry.progress,
    );
  }
  for (const ps of body.playStates) {
    await upsertPlayState(
      pool,
      userId,
      ps.storageKey,
      ps.payload,
      ps.progressScore,
      ps.updatedAt,
    );
  }
  return getProgressSnapshot(pool, userId);
}

export async function resetCatalogueProgress(pool: Pool, userId: string): Promise<number> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `DELETE FROM user_catalogue_progress WHERE user_id = $1 RETURNING id`,
      [userId],
    );
    return rows.length;
  });
}
