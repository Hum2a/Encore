import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  createLibraryWitness,
  LIBRARY_BASE_URL,
  LIBRARY_MANIFEST,
  libraryHash,
  verifyLibraryWitness,
} from './library.js';
import { createLibraryClient } from './library-client.js';
import { librarySearchKey, searchLibraryRows } from './library-search.js';
import { applyMove, initPlay, validateSavedPlay } from './kinship-game-module.js';
import { getGuessedAnimal } from './library.js';
import { ANIMALS, resolveAnimalName, visibleTree } from './taxonomy.js';
import { layoutKinshipTree } from './tree-layout.js';
import type { LibraryManifest, LibraryRecord } from './library-types.js';

const speciesId = 8180755;
const shard = speciesId % LIBRARY_MANIFEST.shardCount;
const base = new URL(`../../../apps/web/public${LIBRARY_BASE_URL}/`, import.meta.url);
const bytes = readFileSync(new URL(`species/${shard}.json.gz`, base));
const manifestBytes = readFileSync(new URL('manifest.json', base));
const full = JSON.parse(manifestBytes.toString()) as LibraryManifest;
const records = JSON.parse(gunzipSync(bytes).toString()) as LibraryRecord[];
const witness = createLibraryWitness(
  records,
  records.findIndex((record) => record[0] === speciesId),
  full,
);
const lion = resolveAnimalName('Lion')!;
const puzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: lion.id,
  difficulty: lion.difficulty,
  maxGuesses: 20,
};

describe('complete frozen species library', () => {
  it('covers the complete accepted Animalia source with bounded asset shards', () => {
    expect(LIBRARY_MANIFEST.speciesCount).toBeGreaterThan(1_800_000);
    expect(full.species.reduce((n, entry) => n + entry.count, 0)).toBe(
      LIBRARY_MANIFEST.speciesCount,
    );
    expect(full.species).toHaveLength(1024);
    expect(libraryHash(bytes)).toBe(full.species[shard]!.sha256);
    expect(libraryHash(manifestBytes)).toBe(LIBRARY_MANIFEST.indexSha256);
    expect(LIBRARY_MANIFEST.archiveUrl).toContain('/2023-08-28/');
  });
  it('authenticates species and rejects changed names, lineages, positions and proofs', () => {
    expect(verifyLibraryWitness(witness)).toBe(true);
    expect(verifyLibraryWitness({ ...witness, index: witness.index + 1 })).toBe(false);
    expect(verifyLibraryWitness({ ...witness, version: 'live' })).toBe(false);
    expect(verifyLibraryWitness({ ...witness, siblings: [] })).toBe(false);
    expect(verifyLibraryWitness({ ...witness, shardSiblings: [] })).toBe(false);
    expect(verifyLibraryWitness({ ...witness, count: witness.count + 1 })).toBe(false);
    const record = structuredClone(witness.record) as unknown as unknown[];
    record[1] = 'Invented species';
    expect(verifyLibraryWitness({ ...witness, record })).toBe(false);
    const lineage = structuredClone(witness.record) as unknown as unknown[][];
    lineage[4] = [
      [1, 0, 'Animalia'],
      [speciesId, 6, 'Invented species'],
    ];
    expect(verifyLibraryWitness({ ...witness, record: lineage })).toBe(false);
  });
  it('accepts non-curated species, derives feedback and restores without network state', () => {
    const result = applyMove(initPlay(puzzle), {
      type: 'guess',
      animalId: String(speciesId),
      witness,
    });
    expect(result.valid).toBe(true);
    expect(result.state.guesses[0]?.sharedTaxonId).toBe('1');
    expect(getGuessedAnimal(result.state, String(speciesId)).scientificName).toBe(
      'Abacetus aeneocordatus',
    );
    expect(validateSavedPlay(puzzle, JSON.parse(JSON.stringify(result.state)))).toBe(true);
    expect(
      applyMove(result.state, { type: 'guess', animalId: String(speciesId), witness }).reason,
    ).toBe('duplicate');
    expect(applyMove(initPlay(puzzle), { type: 'guess', animalId: String(speciesId) }).valid).toBe(
      false,
    );
    expect(visibleTree(result.state).some((node) => node.id === String(speciesId))).toBe(true);
    expect(visibleTree(result.state).some((node) => node.name === 'Felidae')).toBe(false);
    const forged = {
      ...result.state,
      guesses: [{ ...result.state.guesses[0], witness: { ...witness, siblings: [] } }],
    };
    expect(validateSavedPlay(puzzle, forged)).toBe(false);
    const curated = applyMove(initPlay(puzzle), { type: 'guess', animalId: lion.id }).state;
    expect(
      validateSavedPlay(puzzle, { ...curated, guesses: [{ ...curated.guesses[0], witness }] }),
    ).toBe(false);
  });
  it('searches genus, epithet and exact aliases without duplicate results', () => {
    const rows = JSON.parse(
      gunzipSync(readFileSync(new URL('search/ab.json.gz', base))).toString(),
    );
    expect(searchLibraryRows(rows, 'Abacetus aeneocordatus')[0]?.id).toBe(String(speciesId));
    expect(librarySearchKey('  Ábacetus ')).toBe('ab');
    expect(librarySearchKey('a')).toBeNull();
    const alias = [
      ['brown fox', 1, 'Test fox', 'Fox'],
      ['fox', 1, 'Test fox', 'Fox'],
      ['fox turtle', 2, 'Test turtle', null],
    ] as const;
    expect(searchLibraryRows(alias, 'fox').map((animal) => animal.id)).toEqual(['1', '2']);
  });
  it('verifies fetched shards, retries failure and caches only bounded local data', async () => {
    let calls = 0;
    const client = createLibraryClient((async (url) => {
      calls++;
      return new Response(String(url).endsWith('manifest.json') ? manifestBytes : bytes);
    }) as typeof fetch);
    expect(verifyLibraryWitness(await client.witness(String(speciesId)))).toBe(true);
    await client.witness(String(speciesId));
    expect(calls).toBe(2);
    let attempts = 0;
    const retry = createLibraryClient(
      (async (url) =>
        new Response(
          String(url).endsWith('manifest.json')
            ? manifestBytes
            : ++attempts === 1
              ? new Uint8Array([1])
              : bytes,
        )) as typeof fetch,
    );
    await expect(retry.witness(String(speciesId))).rejects.toThrow('integrity');
    expect(verifyLibraryWitness(await retry.witness(String(speciesId)))).toBe(true);
  });
});

describe('compact tree layout', () => {
  it('keeps only revealed branches and positions each leaf without overlap', () => {
    let state = initPlay(puzzle);
    for (const name of ['Common frog', 'Human', 'Domestic cat', 'Tiger'])
      state = applyMove(state, { type: 'guess', animalId: resolveAnimalName(name)!.id }).state;
    const layout = layoutKinshipTree(visibleTree(state), state.guesses.at(-1)!.sharedTaxonId, true);
    expect(layout.nodes.some((node) => node.id === lion.id)).toBe(false);
    expect(layout.nodes.filter((node) => node.mystery)).toHaveLength(1);
    const leaves = layout.nodes.filter((node) => node.guessed || node.mystery);
    expect(new Set(leaves.map((node) => node.x)).size).toBe(leaves.length);
    for (const link of layout.links) {
      expect(link.to.y).toBeGreaterThan(link.from.y);
      expect(link.to.x).toBeGreaterThan(0);
      expect(link.to.x).toBeLessThan(layout.width);
    }
    expect(layout.nodes.length).toBeLessThan(visibleTree(state).length);
  });
  it('fits all twenty guesses and removes the mystery at game end', () => {
    let state = initPlay(puzzle);
    for (const animal of ANIMALS.filter((animal) => animal.id !== lion.id).slice(0, 20))
      state = applyMove(state, { type: 'guess', animalId: animal.id }).state;
    const layout = layoutKinshipTree(visibleTree(state), lion.id, false);
    expect(layout.nodes.some((node) => node.mystery)).toBe(false);
    expect(layout.nodes.some((node) => node.id === lion.id)).toBe(true);
    expect(layout.nodes.filter((node) => node.guessed)).toHaveLength(20);
  });
});
