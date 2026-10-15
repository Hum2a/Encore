import type { FrozenArtifact, FrozenChallenge, TextSnapshot } from './schemas.js';
import { unpackTrainerSnapshot } from './snapshot-transport.js';

export type SnapshotLoader = () => Promise<{ default: unknown }>;

const snapshots = new Map<string, Promise<unknown>>();
function readSnapshot(url: URL): Promise<unknown> {
  const key = url.href;
  const cached = snapshots.get(key);
  if (cached) return cached;
  const pending = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Summit snapshot request failed (${response.status})`);
      return response.json() as Promise<unknown>;
    })
    .catch((error: unknown) => {
      snapshots.delete(key);
      throw error;
    });
  snapshots.set(key, pending);
  return pending;
}

/** Hashed JSON assets are shared by the page and generate worker. */
export async function fetchSnapshot(url: URL, member?: string): Promise<{ default: unknown }> {
  const source = await readSnapshot(url);
  const value = member ? (source as Record<string, unknown>)[member] : source;
  if (!value) throw new Error(`Missing Summit snapshot member: ${member}`);
  return {
    default: await unpackTrainerSnapshot(value, (file) => readSnapshot(new URL(file, url))),
  };
}

/** Browser content store. Challenge metadata is small; teams and text load on demand. */
export function createContentLoader(
  challenges: readonly FrozenChallenge[],
  artifacts: Readonly<Record<string, SnapshotLoader>>,
  texts: Readonly<Record<string, SnapshotLoader>>,
) {
  const frozen: unknown[] = [...challenges];
  const descriptions: unknown[] = [];
  const pending = new Map<string, Promise<void>>();
  const loaded = new Set<string>();

  function load(key: string, source: Readonly<Record<string, SnapshotLoader>>, text: boolean) {
    if (loaded.has(key)) return Promise.resolve();
    const cached = pending.get(key);
    if (cached) return cached;
    const importer = source[key];
    if (!importer) return Promise.reject(new Error(`Missing Summit snapshot: ${key}`));
    const request = importer()
      .then(({ default: value }) => {
        if (text) descriptions.push(value as TextSnapshot);
        else frozen.push(value as FrozenArtifact);
        loaded.add(key);
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  }

  async function challenge(id: string, withText = true): Promise<void> {
    // Keep every version's dependencies: old journals and archives must still decode.
    const versions = challenges.filter((c) => c.id === id);
    if (!versions.length) throw new Error(`Unknown Summit challenge: ${id}`);
    await Promise.all(
      versions.flatMap((c) => {
        const refs = [
          ['pool', c.pool],
          ['trainer', c.trainer],
          ['location', c.location],
          ...(c.gauntlet?.stages ?? []).map((ref) => ['trainer', ref] as const),
        ] as const;
        return [
          ...refs.map(([kind, ref]) =>
            load(`${kind}-${ref.id}-v${ref.version}.json`, artifacts, false),
          ),
          ...(withText ? [load(`text-${c.ruleset}.json`, texts, true)] : []),
        ];
      }),
    );
  }

  async function all(): Promise<void> {
    // Sandbox lists even published versions not referenced by a current challenge.
    await Promise.all([
      ...Object.keys(artifacts).map((key) => load(key, artifacts, false)),
      ...Object.keys(texts).map((key) => load(key, texts, true)),
    ]);
  }
  return { frozen, descriptions, challenge, all };
}
