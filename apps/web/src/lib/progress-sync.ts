import { mergeCatalogueProgress } from '@encore/shared';
import { apiUrl } from './session.js';
import {
  catalogueVersionForGame,
  clearLocalCatalogueProgress,
  getCatalogueProgress,
  loadCatalogueProgressFromAccount,
  QUILT_CATALOGUE_VERSION,
  saveCatalogueProgressLocal,
  STITCH_CATALOGUE_VERSION,
  WEAVE_CATALOGUE_VERSION,
  type CatalogueProgress,
} from './catalogue-progress.js';
import {
  listAllPlayStates,
  savePlayState,
  type PersistedPlayState,
} from './play-state-db.js';
import { computePlayProgressScore } from './progress-score.js';

export type ProgressSnapshot = {
  catalogue: Array<{
    gameId: string;
    catalogVersion: string;
    progress: CatalogueProgress;
    updatedAt: string;
  }>;
  playStates: Array<{
    storageKey: string;
    payload: PersistedPlayState;
    progressScore: number;
    updatedAt: string;
  }>;
};

const GAMES = [
  { gameId: 'stitch', catalogVersion: STITCH_CATALOGUE_VERSION },
  { gameId: 'weave', catalogVersion: WEAVE_CATALOGUE_VERSION },
  { gameId: 'quilt', catalogVersion: QUILT_CATALOGUE_VERSION },
] as const;

async function progressFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl}/v1/account/progress${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Progress API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

function clearLegacyLocalStorageBackup(userId: string): void {
  try {
    for (const g of GAMES) {
      localStorage.removeItem(`encore:catalogue:${g.gameId}:${g.catalogVersion}:${userId}`);
    }
  } catch {
    /* ignore */
  }
}

function coerceCatalogueProgress(progress: CatalogueProgress): CatalogueProgress {
  const completed: CatalogueProgress['completed'] = {};
  for (const [token, entry] of Object.entries(progress.completed)) {
    completed[token] = {
      completedAt: entry.completedAt,
      bestTimeMs: Math.max(0, Math.round(entry.bestTimeMs)),
    };
  }
  return { completed, bonus: progress.bonus };
}

function isPersistedPlayState(value: unknown): value is PersistedPlayState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    'puzzle' in v &&
    'playState' in v &&
    typeof v.difficulty === 'string' &&
    v.difficulty.length > 0 &&
    typeof v.elapsedMs === 'number' &&
    Number.isFinite(v.elapsedMs)
  );
}

/** Collect local catalogue (+ legacy localStorage backup) and play-states, sync, write IDB. */
export async function syncProgressWithServer(userId: string): Promise<ProgressSnapshot | null> {
  const catalogue = [];
  for (const g of GAMES) {
    const local = await getCatalogueProgress(g.gameId, g.catalogVersion);
    const legacy = loadCatalogueProgressFromAccount(g.gameId, g.catalogVersion, userId);
    const merged = legacy ? mergeCatalogueProgress(local, legacy) : local;
    catalogue.push({
      gameId: g.gameId,
      catalogVersion: g.catalogVersion,
      progress: coerceCatalogueProgress(merged),
    });
  }

  const localPlays = await listAllPlayStates();
  const playStates = [];
  for (const { key, value } of localPlays) {
    if (!isPersistedPlayState(value)) continue;
    const gameId = key.split(':')[0] ?? '';
    playStates.push({
      storageKey: key,
      payload: {
        ...value,
        elapsedMs: Math.max(0, Math.round(value.elapsedMs)),
      },
      progressScore: Math.max(0, Math.round(computePlayProgressScore(gameId, value.playState))),
      updatedAt: new Date().toISOString(),
    });
  }

  const snapshot = await progressFetch<ProgressSnapshot & { ok: true }>('/sync', {
    method: 'POST',
    body: JSON.stringify({ catalogue, playStates }),
  });

  for (const entry of snapshot.catalogue) {
    await saveCatalogueProgressLocal(entry.gameId, entry.catalogVersion, entry.progress);
  }
  for (const ps of snapshot.playStates) {
    await savePlayState(ps.storageKey, ps.payload);
  }

  clearLegacyLocalStorageBackup(userId);
  return snapshot;
}

export async function pushCatalogueProgress(
  gameId: string,
  catalogVersion: string,
  progress: CatalogueProgress,
): Promise<void> {
  await progressFetch('/catalogue', {
    method: 'PUT',
    body: JSON.stringify({
      gameId,
      catalogVersion,
      progress: coerceCatalogueProgress(progress),
    }),
  });
}

let playUploadTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPlayUpload: {
  storageKey: string;
  payload: PersistedPlayState;
  progressScore: number;
} | null = null;

export function schedulePlayStateUpload(
  storageKey: string,
  payload: PersistedPlayState,
  progressScore: number,
): void {
  pendingPlayUpload = {
    storageKey,
    payload: {
      ...payload,
      elapsedMs: Math.max(0, Math.round(payload.elapsedMs)),
    },
    progressScore: Math.max(0, Math.round(progressScore)),
  };
  if (playUploadTimer) clearTimeout(playUploadTimer);
  playUploadTimer = setTimeout(() => {
    const job = pendingPlayUpload;
    pendingPlayUpload = null;
    playUploadTimer = null;
    if (!job) return;
    void progressFetch('/play-state', {
      method: 'PUT',
      body: JSON.stringify({
        storageKey: job.storageKey,
        payload: job.payload,
        progressScore: job.progressScore,
        updatedAt: new Date().toISOString(),
      }),
    }).catch(() => undefined);
  }, 800);
}

export async function resetCatalogueProgressRemote(): Promise<void> {
  await progressFetch('/catalogue', { method: 'DELETE' });
}

export async function resetCatalogueProgressLocal(userId: string | null): Promise<void> {
  await clearLocalCatalogueProgress();
  if (userId) clearLegacyLocalStorageBackup(userId);
}

export { catalogueVersionForGame };
