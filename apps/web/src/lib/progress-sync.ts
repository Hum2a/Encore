import { mergeCatalogueProgress } from '@encore/shared';
import { GLYPH_GAME_IDS, glyphCatalogueVersion } from '@encore/game-glyph';
import { track } from './analytics.js';
import { apiUrl } from './session.js';
import {
  catalogueVersionForGame,
  clearLocalCatalogueProgress,
  getCatalogueProgress,
  CREST_CATALOGUE_VERSION,
  LATTICE_CATALOGUE_VERSION,
  MELD_CATALOGUE_VERSION,
  NEEDLE_CATALOGUE_VERSION,
  SUMMIT_CATALOGUE_VERSION,
  POLAR_CATALOGUE_VERSION,
  RUNG_CATALOGUE_VERSION,
  loadCatalogueProgressFromAccount,
  QUILT_CATALOGUE_VERSION,
  saveCatalogueProgressLocal,
  STITCH_CATALOGUE_VERSION,
  WEAVE_CATALOGUE_VERSION,
  type CatalogueProgress,
} from './catalogue-progress.js';
import {
  clearPlayState,
  isLegacyUndatedDailyKey,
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
  { gameId: 'parlance', catalogVersion: 'parlance-v1' },
  { gameId: 'stack', catalogVersion: 'stack-v1' },
  { gameId: 'kinship', catalogVersion: 'kinship-v1' },
  { gameId: 'grove', catalogVersion: 'grove-v1' },
  { gameId: 'stitch', catalogVersion: STITCH_CATALOGUE_VERSION },
  { gameId: 'weave', catalogVersion: WEAVE_CATALOGUE_VERSION },
  { gameId: 'quilt', catalogVersion: QUILT_CATALOGUE_VERSION },
  { gameId: 'lattice', catalogVersion: LATTICE_CATALOGUE_VERSION },
  { gameId: 'polar', catalogVersion: POLAR_CATALOGUE_VERSION },
  { gameId: 'crest', catalogVersion: CREST_CATALOGUE_VERSION },
  { gameId: 'rung', catalogVersion: RUNG_CATALOGUE_VERSION },
  { gameId: 'needle', catalogVersion: NEEDLE_CATALOGUE_VERSION },
  { gameId: 'meld', catalogVersion: MELD_CATALOGUE_VERSION },
  { gameId: 'summit', catalogVersion: SUMMIT_CATALOGUE_VERSION },
  ...GLYPH_GAME_IDS.map((gameId) => ({ gameId, catalogVersion: glyphCatalogueVersion(gameId) })),
] as const;

const LAST_USER_KEY = 'encore:last-user-id';
const LAST_SYNC_AT_KEY = 'encore:progress-last-sync-at';

function markProgressSynced(): void {
  try {
    localStorage.setItem(LAST_SYNC_AT_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

/** ISO time of the last successful account progress sync on this device. */
export function getLastProgressSyncAt(): string | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_AT_KEY);
    return raw && raw.length ? raw : null;
  } catch {
    return null;
  }
}

/** Listeners notified after IDB is hydrated from the server. */
const epochListeners = new Set<() => void>();
let progressEpoch = 0;

export function getProgressEpoch(): number {
  return progressEpoch;
}

export function subscribeProgressEpoch(listener: () => void): () => void {
  epochListeners.add(listener);
  return () => {
    epochListeners.delete(listener);
  };
}

export function bumpProgressEpoch(): void {
  progressEpoch += 1;
  for (const listener of epochListeners) {
    try {
      listener();
    } catch {
      /* ignore */
    }
  }
}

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

const isSummitKey = (key: string) => /^summit(-[a-z0-9-]+)?:/.test(key);

/** Storage keys whose local Summit battle was replaced by the account copy. */
const summitSyncNotices = new Set<string>();
const summitNoticeListeners = new Set<() => void>();

/**
 * True (once) when a Summit save under `storageKey` diverged from the copy on
 * the account, so the local attempt was dropped for the server's.
 */
export function takeSummitSyncNotice(storageKey: string): boolean {
  return summitSyncNotices.delete(storageKey);
}

export function subscribeSummitSyncNotices(listener: () => void): () => void {
  summitNoticeListeners.add(listener);
  return () => {
    summitNoticeListeners.delete(listener);
  };
}

/**
 * Section 11 journal merge for Summit saves: completed beats in-progress, an
 * extension beats its prefix, and divergent journals keep the server copy.
 * Returns the local keys that must not be uploaded (the server copy wins) and
 * writes those server copies locally.
 */
async function mergeSummitSaves(
  local: Array<{ key: string; value: PersistedPlayState }>,
): Promise<Set<string>> {
  const keep = new Set<string>();
  if (local.length === 0) return keep;
  const server = await progressFetch<ProgressSnapshot>('');
  const serverByKey = new Map(server.playStates.map((ps) => [ps.storageKey, ps.payload]));
  const { mergeJournals, toJournal } = await import('@encore/game-summit').then(
    ({ mergeJournals, toJournal }) => ({ mergeJournals, toJournal }),
  );
  type State = Parameters<typeof toJournal>[0];
  for (const { key, value } of local) {
    const remote = serverByKey.get(key);
    if (!remote || !isPersistedPlayState(remote)) continue;
    let result: ReturnType<typeof mergeJournals>;
    try {
      result = mergeJournals(
        toJournal(value.playState as State),
        toJournal(remote.playState as State),
      );
    } catch {
      continue;
    }
    if (result?.source !== 'server') continue;
    keep.add(key);
    await savePlayState(key, remote);
    if (result.voidLocal) {
      summitSyncNotices.add(key);
      track('summit_replay_rejected', { reason: 'sync_divergent' });
    }
  }
  if (keep.size > 0) for (const listener of summitNoticeListeners) listener();
  return keep;
}

async function applyProgressSnapshot(snapshot: ProgressSnapshot): Promise<void> {
  for (const entry of snapshot.catalogue) {
    await saveCatalogueProgressLocal(entry.gameId, entry.catalogVersion, entry.progress);
  }
  for (const ps of snapshot.playStates) {
    if (isLegacyUndatedDailyKey(ps.storageKey)) continue;
    if (!isPersistedPlayState(ps.payload)) continue;
    await savePlayState(ps.storageKey, ps.payload);
  }
  markProgressSynced();
  bumpProgressEpoch();
}

/** Resolve signed-in user id for progress uploads (session cookie + legacy localStorage). */
export async function resolveProgressUserId(): Promise<string | null> {
  try {
    const { getAuthUser } = await import('./auth.js');
    const user = await getAuthUser();
    if (user?.id) {
      try {
        localStorage.setItem(LAST_USER_KEY, user.id);
      } catch {
        /* ignore */
      }
      return user.id;
    }
  } catch {
    /* fall through */
  }
  try {
    const cached = localStorage.getItem(LAST_USER_KEY);
    return cached && cached.length > 0 ? cached : null;
  } catch {
    return null;
  }
}

export async function isSignedInForProgress(): Promise<boolean> {
  return (await resolveProgressUserId()) != null;
}

/** GET server snapshot and write into IndexedDB (no local merge). */
export async function pullProgressFromServer(): Promise<ProgressSnapshot | null> {
  const snapshot = await progressFetch<ProgressSnapshot>('');
  await applyProgressSnapshot(snapshot);
  return snapshot;
}

/**
 * Merge local ∪ server for a signed-in user, then hydrate IDB.
 * Prefer this on boot / visibility so unpushed local progress is not wiped.
 */
export async function hydrateSignedInProgress(): Promise<ProgressSnapshot | null> {
  const userId = await resolveProgressUserId();
  if (!userId) return null;
  return syncProgressWithServer(userId);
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
  const summitLocal = localPlays.filter(
    (p): p is { key: string; value: PersistedPlayState } =>
      isSummitKey(p.key) && isPersistedPlayState(p.value),
  );
  const serverWins = await mergeSummitSaves(summitLocal).catch(() => new Set<string>());
  const playStates = [];
  for (const { key, value } of localPlays) {
    if (isLegacyUndatedDailyKey(key)) continue;
    if (!isPersistedPlayState(value)) continue;
    if (serverWins.has(key)) continue;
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

  await applyProgressSnapshot(snapshot);
  clearLegacyLocalStorageBackup(userId);
  return snapshot;
}

export async function pushCatalogueProgress(
  gameId: string,
  catalogVersion: string,
  progress: CatalogueProgress,
): Promise<void> {
  if (!(await isSignedInForProgress())) return;
  try {
    await progressFetch('/catalogue', {
      method: 'PUT',
      body: JSON.stringify({
        gameId,
        catalogVersion,
        progress: coerceCatalogueProgress(progress),
      }),
    });
  } catch (err) {
    track('error.client', {
      kind: 'progress.push_catalogue',
      message: String((err as Error)?.message ?? err).slice(0, 200),
    });
    // One retry
    await progressFetch('/catalogue', {
      method: 'PUT',
      body: JSON.stringify({
        gameId,
        catalogVersion,
        progress: coerceCatalogueProgress(progress),
      }),
    }).catch((retryErr) => {
      track('error.client', {
        kind: 'progress.push_catalogue_retry',
        message: String((retryErr as Error)?.message ?? retryErr).slice(0, 200),
      });
    });
  }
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
    void (async () => {
      if (!(await isSignedInForProgress())) return;
      const body = JSON.stringify({
        storageKey: job.storageKey,
        payload: job.payload,
        progressScore: job.progressScore,
        updatedAt: new Date().toISOString(),
      });
      try {
        await progressFetch('/play-state', { method: 'PUT', body });
      } catch (err) {
        track('error.client', {
          kind: 'progress.push_play_state',
          message: String((err as Error)?.message ?? err).slice(0, 200),
        });
        await progressFetch('/play-state', { method: 'PUT', body }).catch((retryErr) => {
          track('error.client', {
            kind: 'progress.push_play_state_retry',
            message: String((retryErr as Error)?.message ?? retryErr).slice(0, 200),
          });
        });
      }
    })();
  }, 800);
}

/** Clear local board and delete the matching Neon row when signed in. */
export async function clearPlayStateSynced(storageKey: string): Promise<void> {
  await clearPlayState(storageKey);
  if (!(await isSignedInForProgress())) return;
  try {
    await progressFetch(`/play-state?storageKey=${encodeURIComponent(storageKey)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    track('error.client', {
      kind: 'progress.delete_play_state',
      message: String((err as Error)?.message ?? err).slice(0, 200),
    });
  }
}

export async function resetCatalogueProgressRemote(): Promise<void> {
  await progressFetch('/catalogue', { method: 'DELETE' });
}

export async function resetCatalogueProgressLocal(userId: string | null): Promise<void> {
  await clearLocalCatalogueProgress();
  if (userId) clearLegacyLocalStorageBackup(userId);
}

export { catalogueVersionForGame, GAMES as PROGRESS_SYNC_GAMES };
