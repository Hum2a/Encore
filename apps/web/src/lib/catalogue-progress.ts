const DB_NAME = 'encore';
const STORE = 'catalogue-progress';
const VERSION = 2;
const PLAY_STORE = 'play-state';

export const STITCH_CATALOGUE_VERSION = 'stitch-v2';
export const WEAVE_CATALOGUE_VERSION = 'weave-v1';
export const QUILT_CATALOGUE_VERSION = 'quilt-v1';

export function catalogueVersionForGame(gameId: string): string {
  if (gameId === 'weave') return WEAVE_CATALOGUE_VERSION;
  if (gameId === 'quilt') return QUILT_CATALOGUE_VERSION;
  return STITCH_CATALOGUE_VERSION;
}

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

function cloudKey(gameId: string, catalogVersion: string, userId: string): string {
  return `encore:catalogue:${gameId}:${catalogVersion}:${userId}`;
}

/** Merge device progress with optional account-scoped localStorage backup (claim sync). */
function mergeProgress(a: CatalogueProgress, b: CatalogueProgress): CatalogueProgress {
  const completed = { ...a.completed };
  for (const [token, entry] of Object.entries(b.completed)) {
    const prev = completed[token];
    if (!prev) completed[token] = entry;
    else {
      completed[token] = {
        completedAt: prev.completedAt < entry.completedAt ? prev.completedAt : entry.completedAt,
        bestTimeMs: Math.min(prev.bestTimeMs, entry.bestTimeMs),
      };
    }
  }
  const bonus = [...a.bonus];
  for (const entry of b.bonus) {
    if (!bonus.some((x) => x.token === entry.token)) bonus.push(entry);
  }
  return { completed, bonus };
}

export function syncCatalogueProgressToAccount(
  gameId: string,
  catalogVersion: string,
  userId: string,
  progress: CatalogueProgress,
): void {
  try {
    localStorage.setItem(cloudKey(gameId, catalogVersion, userId), JSON.stringify(progress));
  } catch {
    /* quota / private mode */
  }
}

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

/** After sign-in/claim: merge account backup into IndexedDB and re-backup. */
export async function mergeCatalogueProgressForUser(
  gameId: string,
  catalogVersion: string,
  userId: string,
): Promise<CatalogueProgress> {
  const local = await getCatalogueProgress(gameId, catalogVersion);
  const remote = loadCatalogueProgressFromAccount(gameId, catalogVersion, userId);
  const merged = remote ? mergeProgress(local, remote) : local;
  await saveProgress(gameId, catalogVersion, merged);
  syncCatalogueProgressToAccount(gameId, catalogVersion, userId, merged);
  return merged;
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
  try {
    const userRaw = localStorage.getItem('encore:last-user-id');
    if (userRaw) syncCatalogueProgressToAccount(gameId, catalogVersion, userRaw, progress);
  } catch {
    /* ignore */
  }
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
