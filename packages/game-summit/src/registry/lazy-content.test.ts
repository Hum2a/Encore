import { dailySeed } from '@encore/engine-core';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGES, ARTIFACT_LOADERS, TEXT_LOADERS } from '../generated/lazy-index.js';
import { FROZEN_CONTENT, TEXT_SNAPSHOTS } from '../generated/index.js';
import { createSummitModule } from '../summit-module.js';
import { battleSetup } from '../battle-setup.js';
import { createContentRegistry, summitContent } from './content.js';
import { createTextRegistry } from './text.js';
import { createContentLoader, fetchSnapshot, type SnapshotLoader } from './lazy-content.js';
import type { FrozenChallenge } from './schemas.js';

const challenges = CHALLENGES as unknown as FrozenChallenge[];
const ids = [...new Set(challenges.map((c) => c.id))];
// Native Node fetch has no file: transport; serve the unchanged generated JSON in tests.
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL) => new Response(await readFile(url, 'utf8'))),
  );
});
afterEach(() => vi.unstubAllGlobals());
function setup() {
  const artifacts = Object.fromEntries(
    Object.entries(ARTIFACT_LOADERS).map(([key, load]) => [key, vi.fn(load)]),
  );
  const texts = Object.fromEntries(
    Object.entries(TEXT_LOADERS).map(([key, load]) => [key, vi.fn(load)]),
  );
  const loader = createContentLoader(challenges, artifacts, texts);
  return { ...loader, artifacts, texts, registry: createContentRegistry(loader.frozen) };
}

describe('lazy frozen content', () => {
  it('loads Red without other pools, trainers or generation text, and refreshes existing readers', async () => {
    const store = setup();
    const text = createTextRegistry(store.descriptions);
    expect(store.registry.list('pool')).toEqual([]);
    expect(text.text('gen3')).toBeNull();
    await store.challenge('summit');
    expect([...new Set(store.registry.list('pool').map((p) => p.id))]).toEqual(['gen3-classic']);
    expect(
      store.registry
        .list('pool')
        .map((p) => p.version)
        .sort((a, b) => a - b),
    ).toEqual([1, 2, 3]);
    expect(store.registry.list('trainer').map((t) => t.id)).toEqual(['red']);
    expect(store.registry.list('location').map((l) => l.id)).toEqual(['mt-silver']);
    expect(text.text('gen3')).toEqual(createTextRegistry(TEXT_SNAPSHOTS).text('gen3'));
    expect(store.artifacts['pool-gen1-kanto-v1.json']).not.toHaveBeenCalled();
    expect(store.artifacts['pool-gen4-sinnoh-v1.json']).not.toHaveBeenCalled();
    expect(store.texts['text-gen1.json']).not.toHaveBeenCalled();
    expect(store.texts['text-gen4.json']).not.toHaveBeenCalled();
  });

  it('deduplicates concurrent/shared dependencies and lets a worker omit descriptions', async () => {
    const store = setup();
    await Promise.all([store.challenge('summit', false), store.challenge('summit-draft', false)]);
    expect(store.artifacts['pool-gen3-classic-v1.json']).toHaveBeenCalledTimes(1);
    expect(store.artifacts['trainer-red-v1.json']).toHaveBeenCalledTimes(1);
    expect(store.descriptions).toEqual([]);
    await store.challenge('summit');
    await store.challenge('summit');
    expect(store.texts['text-gen3.json']).toHaveBeenCalledTimes(1);
    expect(store.artifacts['pool-gen3-classic-v1.json']).toHaveBeenCalledTimes(1);
  });

  it('loads all gauntlet stages and the champion', async () => {
    const store = setup();
    await store.challenge('summit-gauntlet');
    expect(store.registry.list('trainer').map((t) => t.id)).toEqual([
      'agatha',
      'blue',
      'bruno',
      'lance',
      'lorelei',
    ]);
  });

  it.each(ids)(
    '%s generates and decodes identical puzzles for every tier with only its content',
    async (id) => {
      const store = setup();
      await store.challenge(id);
      const lazy = createSummitModule(id, store.registry);
      const eager = createSummitModule(id);
      for (const date of ['2026-11-01', '2026-11-07', '2027-01-05']) {
        for (const difficulty of ['easy', 'medium', 'hard']) {
          const opts = { date, difficulty, seed: dailySeed(id, date, difficulty) };
          const actual = lazy.generate(opts);
          const expected = eager.generate(opts);
          expect(actual).toEqual(expected);
          expect(lazy.decode(eager.encode(expected.puzzle))).toEqual(expected.puzzle);
          expect(lazy.init(actual.puzzle)).toEqual(eager.init(expected.puzzle));
          expect(battleSetup(actual.puzzle, 0, store.registry)).toEqual(
            battleSetup(expected.puzzle, 0, summitContent),
          );
        }
      }
    },
  );

  it('retains dependencies from earlier challenge versions for archives and restores', async () => {
    const original = challenges.find((c) => c.id === 'summit')!;
    const next = { ...original, version: 2, trainer: { id: 'blue', version: 1 } };
    const store = createContentLoader([original, next], ARTIFACT_LOADERS, TEXT_LOADERS);
    await store.challenge('summit');
    const registry = createContentRegistry(store.frozen);
    expect(registry.get('challenge', 'summit@1')).toEqual(original);
    expect(registry.get('challenge', 'summit@2')).toEqual(next);
    expect(registry.get('trainer', 'red@1')).toEqual(summitContent.get('trainer', 'red@1'));
    expect(registry.get('trainer', 'blue@1')).toEqual(summitContent.get('trainer', 'blue@1'));
  });

  it('retries failed imports, reports unknown ids and missing dependencies', async () => {
    const original = challenges.find((c) => c.id === 'summit')!;
    const source = ARTIFACT_LOADERS['pool-gen3-classic-v1.json']!;
    const load = vi
      .fn<SnapshotLoader>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(source);
    const store = createContentLoader(
      [original],
      { ...ARTIFACT_LOADERS, 'pool-gen3-classic-v1.json': load },
      TEXT_LOADERS,
    );
    await expect(store.challenge('summit')).rejects.toThrow('offline');
    await store.challenge('summit');
    expect(load).toHaveBeenCalledTimes(2);
    await expect(store.challenge('summit-unknown')).rejects.toThrow('Unknown Summit challenge');
    await expect(createContentLoader([original], {}, {}).challenge('summit')).rejects.toThrow(
      'Missing Summit snapshot',
    );
  });

  it('rejects failed HTTP responses and malformed JSON without marking the snapshot loaded', async () => {
    const url = new URL('../generated/pool-gen3-classic-v1.json', import.meta.url);
    url.search = '?retry-contract';
    vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 503 }));
    await expect(fetchSnapshot(url)).rejects.toThrow('503');
    vi.mocked(fetch).mockResolvedValueOnce(new Response('broken json'));
    await expect(fetchSnapshot(url)).rejects.toThrow();
    expect((await fetchSnapshot(url)).default).toEqual(summitContent.get('pool', 'gen3-classic@1'));
  });

  it('shares a trainer download while selecting only the requested frozen members', async () => {
    const url = new URL(
      '../generated/transport-trainers-gen9.json?shared-contract',
      import.meta.url,
    );
    const first = await fetchSnapshot(url, 'trainer-iris-v1.json');
    const second = await fetchSnapshot(url, 'trainer-leon-v1.json');
    expect(first.default).toEqual(summitContent.get('trainer', 'iris@1'));
    expect(second.default).toEqual(summitContent.get('trainer', 'leon@1'));
    expect(
      vi.mocked(fetch).mock.calls.filter(([request]) => String(request) === url.href),
    ).toHaveLength(1);
    await expect(fetchSnapshot(url, 'missing.json')).rejects.toThrow(
      'Missing Summit snapshot member',
    );
  });

  it('loads the complete catalog for sandbox and cross-challenge collections without duplicates', async () => {
    const store = setup();
    await store.challenge('summit');
    await Promise.all([store.all(), store.all()]);
    for (const kind of ['pool', 'trainer', 'location', 'challenge'] as const) {
      expect(store.registry.list(kind)).toEqual(summitContent.list(kind));
    }
    expect(store.frozen).toHaveLength(FROZEN_CONTENT.length);
    for (const load of Object.values(store.artifacts)) expect(load).toHaveBeenCalledTimes(1);
  });
});
