import { isAtlasGameId } from '@encore/game-atlas';
import { glyphCatalogueVersion, isGlyphGameId } from '@encore/game-glyph';
import { mergeCatalogueProgress } from '@encore/shared';

const DB_NAME = 'encore';
const STORE = 'catalogue-progress';
const VERSION = 2;
const PLAY_STORE = 'play-state';

export const STITCH_CATALOGUE_VERSION = 'stitch-v2';
export const WEAVE_CATALOGUE_VERSION = 'weave-v1';
export const QUILT_CATALOGUE_VERSION = 'quilt-v1';
export const LATTICE_CATALOGUE_VERSION = 'lattice-v1';
export const POLAR_CATALOGUE_VERSION = 'polar-v1';
export const CREST_CATALOGUE_VERSION = 'crest-v1';
export const RUNG_CATALOGUE_VERSION = 'rung-v1';
export const NEEDLE_CATALOGUE_VERSION = 'needle-v1';
export const MELD_CATALOGUE_VERSION = 'meld-v1';
export const SUMMIT_CATALOGUE_VERSION = 'summit-v1';

export function catalogueVersionForGame(gameId: string): string {
  if (gameId === 'parlance') return 'parlance-v1';
  if (gameId === 'stack') return 'stack-v1';
  if (gameId === 'kinship') return 'kinship-v1';
  if (gameId === 'grove') return 'grove-v1';
  if (isAtlasGameId(gameId)) return gameId === 'atlas' ? 'atlas-v1' : `${gameId}-v1`;
  if (gameId === 'weave') return WEAVE_CATALOGUE_VERSION;
  if (gameId === 'quilt') return QUILT_CATALOGUE_VERSION;
  if (gameId === 'lattice') return LATTICE_CATALOGUE_VERSION;
  if (gameId === 'polar') return POLAR_CATALOGUE_VERSION;
  if (gameId === 'crest') return CREST_CATALOGUE_VERSION;
  if (gameId === 'rung') return RUNG_CATALOGUE_VERSION;
  if (gameId === 'needle') return NEEDLE_CATALOGUE_VERSION;
  if (gameId === 'meld') return MELD_CATALOGUE_VERSION;
  if (gameId === 'summit') return SUMMIT_CATALOGUE_VERSION;
  if (isGlyphGameId(gameId)) return glyphCatalogueVersion(gameId);
  return STITCH_CATALOGUE_VERSION;
}

export interface CatalogueCompletion {
  completedAt: string;
  bestTimeMs: number;
  bestBattleScore?: number | undefined;
}

export interface CatalogueBonusEntry {
  token: string;
  difficulty: 'easy' | 'medium' | 'hard';
  createdAt: string;
}

export interface CatalogueProgress {
  completed: Record<string, CatalogueCompletion>;
  bonus: CatalogueBonusEntry[];
}

function emptyProgress(): CatalogueProgress {
  return { completed: {}, bonus: [] };
}

export function progressKey(gameId: string, catalogVersion: string): string {
  return `${gameId}:${catalogVersion}`;
}

export function curatedClearedCount(
  progress: CatalogueProgress,
  curatedTokens: readonly string[],
): number {
  let n = 0;
  for (const token of curatedTokens) {
    if (progress.completed[token]) n += 1;
  }
  return n;
}

export function endlessUnlocked(cleared: number, curatedTotal: number): boolean {
  return curatedTotal > 0 && cleared >= curatedTotal;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PLAY_STORE)) {
        db.createObjectStore(PLAY_STORE);
      }
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export async function getCatalogueProgress(
  gameId: string,
  catalogVersion: string,
): Promise<CatalogueProgress> {
  const db = await openDb();
  const key = progressKey(gameId, catalogVersion);
  const result = await new Promise<CatalogueProgress | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB read failed'));
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as CatalogueProgress | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB get failed'));
  });
  db.close();
  return result ?? emptyProgress();
}

function cloudKey(gameId: string, catalogVersion: string, userId: string): string {
  return `encore:catalogue:${gameId}:${catalogVersion}:${userId}`;
}

/** @deprecated Prefer server sync; kept to migrate one-time localStorage backups. */
export function loadCatalogueProgressFromAccount(
  gameId: string,
  catalogVersion: string,
  userId: string,
): CatalogueProgress | null {
  try {
    const raw = localStorage.getItem(cloudKey(gameId, catalogVersion, userId));
    if (!raw) return null;
    return JSON.parse(raw) as CatalogueProgress;
  } catch {
    return null;
  }
}

export async function saveCatalogueProgressLocal(
  gameId: string,
  catalogVersion: string,
  progress: CatalogueProgress,
): Promise<void> {
  const db = await openDb();
  const key = progressKey(gameId, catalogVersion);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    tx.objectStore(STORE).put(progress, key);
  });
  db.close();
}

export async function clearLocalCatalogueProgress(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
    tx.objectStore(STORE).clear();
  });
  db.close();
}

/**
 * @deprecated Use syncProgressWithServer from progress-sync.ts after auth.
 * Kept for callers that only need local+legacy merge without network.
 */
export async function mergeCatalogueProgressForUser(
  gameId: string,
  catalogVersion: string,
  userId: string,
): Promise<CatalogueProgress> {
  const local = await getCatalogueProgress(gameId, catalogVersion);
  const remote = loadCatalogueProgressFromAccount(gameId, catalogVersion, userId);
  const merged = remote ? mergeCatalogueProgress(local, remote) : local;
  await saveCatalogueProgressLocal(gameId, catalogVersion, merged);
  return merged;
}

export async function markCatalogueCompleted(
  gameId: string,
  catalogVersion: string,
  token: string,
  elapsedMs: number,
  bestBattleScore?: number,
): Promise<CatalogueProgress> {
  const progress = await getCatalogueProgress(gameId, catalogVersion);
  const prev = progress.completed[token];
  const bestTimeMs =
    prev && typeof prev.bestTimeMs === 'number' ? Math.min(prev.bestTimeMs, elapsedMs) : elapsedMs;
  const nextScore =
    bestBattleScore !== undefined
      ? Math.max(prev?.bestBattleScore ?? 0, bestBattleScore)
      : prev?.bestBattleScore;
  progress.completed[token] = {
    completedAt: prev?.completedAt ?? new Date().toISOString(),
    bestTimeMs,
    ...(nextScore !== undefined ? { bestBattleScore: nextScore } : {}),
  };
  await saveCatalogueProgressLocal(gameId, catalogVersion, progress);
  void (async () => {
    try {
      const { isSignedInForProgress, pushCatalogueProgress } = await import('./progress-sync.js');
      if (!(await isSignedInForProgress())) return;
      await pushCatalogueProgress(gameId, catalogVersion, progress);
    } catch {
      /* tracked inside push */
    }
  })();
  return progress;
}

export async function addBonusPuzzle(
  gameId: string,
  catalogVersion: string,
  token: string,
  difficulty: 'easy' | 'medium' | 'hard',
): Promise<CatalogueProgress> {
  const progress = await getCatalogueProgress(gameId, catalogVersion);
  if (!progress.bonus.some((b) => b.token === token)) {
    progress.bonus.push({
      token,
      difficulty,
      createdAt: new Date().toISOString(),
    });
    await saveCatalogueProgressLocal(gameId, catalogVersion, progress);
    void (async () => {
      try {
        const { isSignedInForProgress, pushCatalogueProgress } = await import('./progress-sync.js');
        if (!(await isSignedInForProgress())) return;
        await pushCatalogueProgress(gameId, catalogVersion, progress);
      } catch {
        /* tracked inside push */
      }
    })();
  }
  return progress;
}

export { mergeCatalogueProgress };
