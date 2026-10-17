import {
  LIBRARY_BASE_URL,
  LIBRARY_MANIFEST,
  libraryHash,
  createLibraryWitness,
  verifyLibraryWitness,
} from './library.js';
import { librarySearchKey, searchLibraryRows, type LibrarySearchRow } from './library-search.js';
import type { LibraryManifest, LibraryRecord, LibraryWitness } from './library-types.js';

// Network adapter only. Generation, guesses and restored-state validation stay pure.
export function createLibraryClient(fetcher: typeof fetch = fetch) {
  const cache = new Map<string, Promise<unknown>>();
  let manifest: Promise<LibraryManifest> | null = null;
  async function getManifest(): Promise<LibraryManifest> {
    if (!manifest)
      manifest = (async () => {
        const response = await fetcher(`${LIBRARY_BASE_URL}/manifest.json`, {
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw new Error('The species library could not be loaded.');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (libraryHash(bytes) !== LIBRARY_MANIFEST.indexSha256)
          throw new Error('Species library integrity check failed.');
        return JSON.parse(new TextDecoder().decode(bytes)) as LibraryManifest;
      })();
    try {
      return await manifest;
    } catch (error) {
      manifest = null;
      throw error;
    }
  }
  async function read<T>(path: string, expectedHash: string): Promise<T> {
    const existing = cache.get(path);
    if (existing) {
      cache.delete(path);
      cache.set(path, existing);
      return existing as Promise<T>;
    }
    const pending = (async () => {
      const response = await fetcher(`${LIBRARY_BASE_URL}/${path}`, {
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error('The species library could not be loaded. Try again.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (libraryHash(bytes) !== expectedHash)
        throw new Error('Species library integrity check failed.');
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(stream).text()) as T;
    })();
    cache.set(path, pending);
    if (cache.size > 6) cache.delete(cache.keys().next().value!);
    try {
      return await pending;
    } catch (error) {
      if (cache.get(path) === pending) cache.delete(path);
      throw error;
    }
  }
  return {
    async search(query: string) {
      const key = librarySearchKey(query);
      if (!key) return [];
      const full = await getManifest();
      const entry = full.search[key];
      if (!key || !entry) return [];
      return searchLibraryRows(
        await read<LibrarySearchRow[]>(`search/${key}.json.gz`, entry.sha256),
        query,
      );
    },
    async witness(id: string): Promise<LibraryWitness> {
      if (!/^\d+$/.test(id)) throw new Error('Unknown library species');
      const shard = Number(id) % LIBRARY_MANIFEST.shardCount;
      const full = await getManifest();
      const entry = full.species[shard]!;
      const records = await read<LibraryRecord[]>(`species/${shard}.json.gz`, entry.sha256);
      const index = records.findIndex((record) => String(record[0]) === id);
      const witness = createLibraryWitness(records, index, full);
      if (!verifyLibraryWitness(witness)) throw new Error('Species record integrity check failed.');
      return witness;
    },
    clearCache: () => {
      cache.clear();
      manifest = null;
    },
  };
}
