const DB_NAME = 'encore';
const STORE = 'catalogue-progress';
const VERSION = 2;
const PLAY_STORE = 'play-state';

export const ZIP_CATALOGUE_VERSION = 'zip-v2';

export interface CatalogueCompletion {
  completedAt: string;
  bestTimeMs: number;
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

async function saveProgress(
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

export async function markCatalogueCompleted(
  gameId: string,
  catalogVersion: string,
  token: string,
  elapsedMs: number,
): Promise<CatalogueProgress> {
  const progress = await getCatalogueProgress(gameId, catalogVersion);
  const prev = progress.completed[token];
  const bestTimeMs =
    prev && typeof prev.bestTimeMs === 'number' ? Math.min(prev.bestTimeMs, elapsedMs) : elapsedMs;
  progress.completed[token] = {
    completedAt: prev?.completedAt ?? new Date().toISOString(),
    bestTimeMs,
  };
  await saveProgress(gameId, catalogVersion, progress);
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
    await saveProgress(gameId, catalogVersion, progress);
  }
  return progress;
}
