import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { applyMove, initPlay } from './grove-game-module.js';
import {
  createLibraryWitness,
  getGuessedPlant,
  LIBRARY_BASE_URL,
  LIBRARY_MANIFEST,
  libraryHash,
  verifyLibraryWitness,
} from './library.js';
import { librarySearchKey, searchLibraryRows } from './library-search.js';
import { PLANTS, resolvePlantName } from './taxonomy.js';
import type { LibraryManifest, LibraryRecord } from './library-types.js';

const curated = new Set(PLANTS.map((plant) => Number(plant.id)));
const base = new URL(`../../../apps/web/public${LIBRARY_BASE_URL}/`, import.meta.url);
const manifestBytes = readFileSync(new URL('manifest.json', base));
const full = JSON.parse(manifestBytes.toString()) as LibraryManifest;

function nonCurated(): { records: LibraryRecord[]; index: number; shard: number } {
  for (let shard = 0; shard < full.species.length; shard++) {
    if (!full.species[shard]?.count) continue;
    const records = JSON.parse(
      gunzipSync(readFileSync(new URL(`species/${shard}.json.gz`, base))).toString(),
    ) as LibraryRecord[];
    const index = records.findIndex((record) => !curated.has(record[0]));
    if (index >= 0) return { records, index, shard };
  }
  throw new Error('No non-curated plant in the library');
}

const found = nonCurated();
const speciesId = found.records[found.index]![0];
const witness = createLibraryWitness(found.records, found.index, full);
const tomato = resolvePlantName('Tomato')!;
const puzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: tomato.id,
  difficulty: tomato.difficulty,
  maxGuesses: 20,
};

describe('Plantae guess library', () => {
  it('covers accepted Plantae species in bounded shards', () => {
    expect(LIBRARY_MANIFEST.speciesCount).toBeGreaterThan(100_000);
    expect(full.species.reduce((n, entry) => n + entry.count, 0)).toBe(
      LIBRARY_MANIFEST.speciesCount,
    );
    expect(full.species).toHaveLength(1024);
    const shardBytes = readFileSync(new URL(`species/${found.shard}.json.gz`, base));
    expect(libraryHash(shardBytes)).toBe(full.species[found.shard]!.sha256);
    expect(libraryHash(manifestBytes)).toBe(LIBRARY_MANIFEST.indexSha256);
    expect(LIBRARY_MANIFEST.archiveUrl).toContain('/2023-08-28/');
    expect(witness.record[4][0]?.[0]).toBe(6);
  });

  it('authenticates a witness and rejects a library species as the answer', () => {
    expect(verifyLibraryWitness(witness)).toBe(true);
    expect(curated.has(speciesId)).toBe(false);
    const result = applyMove(initPlay(puzzle), {
      type: 'guess',
      plantId: String(speciesId),
      witness,
    });
    expect(result.valid).toBe(true);
    expect(result.solved).toBe(false);
    expect(result.state.guesses[0]?.correct).toBe(false);
    expect(getGuessedPlant(result.state, String(speciesId)).scientificName).toBe(
      witness.record[1],
    );
    expect(applyMove(initPlay(puzzle), { type: 'guess', plantId: String(speciesId) }).valid).toBe(
      false,
    );
    const key = librarySearchKey(witness.record[1]);
    expect(key).toBeTruthy();
    const rows = JSON.parse(
      gunzipSync(readFileSync(new URL(`search/${key}.json.gz`, base))).toString(),
    );
    expect(
      searchLibraryRows(rows, witness.record[1]).some((row) => row.id === String(speciesId)),
    ).toBe(true);
  });
});
