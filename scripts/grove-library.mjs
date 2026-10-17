import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { createGunzip, gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { writeLibraryRoot } from './kinship-library-root.mjs';

// Build once from the pinned GBIF dump, never from a changing live search API.
const input = process.argv.find((a) => a.startsWith('--input='))?.slice(8);
const output = process.argv.find((a) => a.startsWith('--output='))?.slice(9);
const manifestPath = process.argv.find((a) => a.startsWith('--manifest='))?.slice(11);
const rootPath = process.argv.find((a) => a.startsWith('--root='))?.slice(7);
if (!input || !output || !manifestPath || !rootPath)
  throw new Error(
    'Use --input=<simple.txt.gz> --output=<NEW directory> --manifest=<NEW file> --root=<NEW file>',
  );
for (const path of [output, manifestPath, rootPath]) {
  if (
    await access(resolve(path)).then(
      () => true,
      () => false,
    )
  )
    throw new Error(`Refusing to overwrite published library: ${path}`);
}
const ranks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];
const shardCount = 1024;
const compress = promisify(gzip);
const curated = JSON.parse(await readFile('packages/game-grove/src/taxonomy-v1.json', 'utf8'));
const curatedPlants = new Map(curated.plants.map((a) => [Number(a.id), a]));
const curatedTaxa = new Map(curated.nodes.map((n) => [Number(n.id), n]));
const higher = new Map();
const species = [];
const synonyms = new Map();
const normalize = (s) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const text = (s) =>
  s === '\\N'
    ? null
    : s.replace(/\\t/g, ' ').replace(/\\n/g, ' ').replace(/\\r/g, ' ').replace(/\\\\/g, '\\');
let rows = 0;
const lines = createInterface({
  input: createReadStream(resolve(input)).pipe(createGunzip()),
  crlfDelay: Infinity,
});
// A few Backbone remarks contain a raw newline, so a physical line can be a
// partial record. Join until the published 30-column schema is whole.
let pending = '';
for await (const line of lines) {
  const record = pending ? `${pending}\n${line}` : line;
  const c = record.split('\t');
  if (c.length < 30) {
    pending = record;
    continue;
  }
  pending = '';
  rows++;
  if (c.length !== 30) throw new Error(`Unexpected source schema at row ${rows}`);
  if (c[10] !== '6') continue;
  const rank = ranks.indexOf(c[5].toLowerCase());
  const name = text(c[19]) ?? text(c[18]);
  if (rank < 0 || !name) continue;
  const id = Number(c[0]);
  if (c[3] === 't') {
    if (rank === 6 && c[16] !== '\\N') {
      const accepted = Number(c[16]);
      if (!synonyms.has(accepted)) synonyms.set(accepted, []);
      synonyms.get(accepted).push(name);
    }
    continue;
  }
  if (rank < 6) higher.set(id, [id, rank, name]);
  else if (c[4] === 'ACCEPTED')
    species.push([id, name, c.slice(10, 17).map((n) => (n === '\\N' ? null : Number(n)))]);
  if (rows % 1000000 === 0) console.log(`Read ${rows.toLocaleString('en-GB')} source rows`);
}
if (pending) throw new Error('Truncated GBIF record at end of dump');
// Normalize every lineage against the source's ranked ancestors. Keep v1's
// curated spellings and paths unchanged where those species already existed.
const details = Array.from({ length: shardCount }, () => []);
const search = new Map();
const rejected = [];
const indexed = new Set();
let aliasCount = 0;
function addSearch(name, id, scientificName, commonName) {
  const normalized = normalize(name);
  if (normalized.length < 2) return;
  const keys = new Set(
    normalized
      .split(' ')
      .filter((word) => word.length >= 2)
      .map((word) => word.slice(0, 2)),
  );
  for (const key of keys) {
    if (!search.has(key)) search.set(key, []);
    search.get(key).push([normalized, id, scientificName, commonName]);
  }
}
for (const [id, scientificName, keys] of species) {
  const own = curatedPlants.get(id);
  const path = own
    ? own.lineage.map((key) => {
        const n = curatedTaxa.get(Number(key));
        return [Number(key), ranks.indexOf(n.rank), n.name];
      })
    : keys.flatMap((key, rank) => {
        if (key === null) return [];
        if (rank === 6) return [[id, 6, scientificName]];
        const node = higher.get(key);
        if (!node || node[1] !== rank) return [];
        return [node];
      });
  if (path[0]?.[0] !== 6 || path.at(-1)?.[0] !== id) {
    rejected.push(id);
    continue;
  }
  const aliases = [...new Set([...(own?.aliases ?? []), ...(synonyms.get(id) ?? [])])]
    .filter(
      (n) =>
        normalize(n) !== normalize(scientificName) && normalize(n) !== normalize(own?.name ?? ''),
    )
    .sort();
  const record = [id, own?.scientificName ?? scientificName, own?.name ?? null, aliases, path];
  details[id % shardCount].push(record);
  indexed.add(id);
  addSearch(record[1], id, record[1], record[2]);
  if (record[2]) addSearch(record[2], id, record[1], record[2]);
  for (const alias of aliases) addSearch(alias, id, record[1], record[2]);
  aliasCount += aliases.length;
}
if (rejected.length)
  throw new Error(`Accepted plants missing kingdom or species: ${rejected.slice(0, 20)}`);
for (const id of curatedPlants.keys())
  if (!indexed.has(id)) throw new Error(`Missing v1 species ${id}`);
await mkdir(resolve(output), { recursive: true });
await mkdir(join(resolve(output), 'species'));
await mkdir(join(resolve(output), 'search'));
const hash = (data) => createHash('sha256').update(data).digest();
const leaf = (record) =>
  hash(Buffer.concat([Buffer.from([0]), Buffer.from(JSON.stringify(record))]));
const branch = (a, b) => hash(Buffer.concat([Buffer.from([1]), a, b]));
const manifest = {
  version: 'gbif-2023-08-28-v1',
  retrieved: '2026-10-17',
  source: 'GBIF Backbone Taxonomy',
  sourceUrl: 'https://doi.org/10.15468/39omei',
  archiveUrl: 'https://hosted-datasets.gbif.org/datasets/backbone/2023-08-28/simple.txt.gz',
  datasetKey: 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c',
  license: 'CC BY 4.0',
  speciesCount: indexed.size,
  synonymCount: aliasCount,
  sourceRows: rows,
  shardCount,
  species: [],
  search: {},
};
let bytes = 0;
for (let start = 0; start < details.length; start += 4) {
  await Promise.all(
    Array.from({ length: Math.min(4, details.length - start) }, async (_, offset) => {
      const shard = start + offset;
      const records = details[shard].sort((a, b) => a[0] - b[0]);
      let hashes = records.map(leaf);
      while (hashes.length > 1) {
        const next = [];
        for (let i = 0; i < hashes.length; i += 2)
          next.push(branch(hashes[i], hashes[i + 1] ?? hashes[i]));
        hashes = next;
      }
      const json = JSON.stringify(records);
      const compressed = await compress(json, { level: 6 });
      if (compressed.length > 20 * 1024 * 1024) throw new Error(`Oversized species shard ${shard}`);
      manifest.species[shard] = {
        count: records.length,
        root: hashes[0]?.toString('hex') ?? '',
        sha256: hash(compressed).toString('hex'),
      };
      await writeFile(join(output, 'species', `${shard}.json.gz`), compressed, { flag: 'wx' });
      bytes += compressed.length;
      details[shard] = null;
      if (shard % 128 === 0) console.log(`Wrote species shard ${shard}/${shardCount}`);
    }),
  );
}
for (const [key, records] of [...search.entries()].sort(([a], [b]) =>
  a < b ? -1 : a > b ? 1 : 0,
)) {
  records.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
  const compressed = await compress(JSON.stringify(records), { level: 6 });
  if (compressed.length > 20 * 1024 * 1024) throw new Error(`Oversized search shard ${key}`);
  manifest.search[key] = { count: records.length, sha256: hash(compressed).toString('hex') };
  await writeFile(join(output, 'search', `${key}.json.gz`), compressed, { flag: 'wx' });
  bytes += compressed.length;
  search.delete(key);
}
manifest.compressedBytes = bytes;
await writeLibraryRoot(manifest, Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`), rootPath);
await writeFile(resolve(manifestPath), `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx' });
await writeFile(join(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
  flag: 'wx',
});
console.log(
  `${indexed.size} accepted plant species, ${aliasCount} synonyms, ${Math.round(bytes / 1048576)}MB compressed`,
);
