const DB_NAME = 'encore';
const STORE = 'play-state';
const CATALOGUE_STORE = 'catalogue-progress';
const VERSION = 2;

export type PersistedPlayState = {
  puzzle: unknown;
  playState: unknown;
  difficulty: string;
  elapsedMs: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
      if (!db.objectStoreNames.contains(CATALOGUE_STORE)) {
        db.createObjectStore(CATALOGUE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export async function savePlayState(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    tx.objectStore(STORE).put(value, key);
  });
  db.close();
}

export async function loadPlayState<T>(key: string): Promise<T | null> {
  const db = await openDb();
  const result = await new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB read failed'));
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB get failed'));
  });
  db.close();
  return result;
}

export function playStateKey(gameId: string, mode: string): string {
  return `${gameId}:${mode}`;
}

export async function clearPlayState(key: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    tx.objectStore(STORE).delete(key);
  });
  db.close();
}

/** True when a non-empty play-state blob exists for the key (used for catalogue "In progress"). */
export async function hasPlayState(key: string): Promise<boolean> {
  const saved = await loadPlayState(key);
  return saved !== null;
}

export async function listAllPlayStates(): Promise<Array<{ key: string; value: unknown }>> {
  const db = await openDb();
  const out = await new Promise<Array<{ key: string; value: unknown }>>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB list failed'));
    const store = tx.objectStore(STORE);
    const req = store.openCursor();
    const rows: Array<{ key: string; value: unknown }> = [];
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        resolve(rows);
        return;
      }
      rows.push({ key: String(cursor.key), value: cursor.value });
      cursor.continue();
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB cursor failed'));
  });
  db.close();
  return out;
}
