import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import manifest from './library-root-v1.json' with { type: 'json' };
import type { LibraryManifest, LibraryRecord, LibraryWitness } from './library-types.js';
import type { Animal, KinshipPlayState } from './types.js';
import { getAnimal } from './taxonomy.js';

export const LIBRARY_MANIFEST = Object.freeze(manifest);
export const LIBRARY_BASE_URL = `/catalogues/kinship-library/${manifest.version}`;
const utf8 = new TextEncoder();
export const libraryHash = (bytes: Uint8Array): string => bytesToHex(sha256(bytes));
export function libraryLeaf(record: LibraryRecord): Uint8Array {
  const bytes = utf8.encode(JSON.stringify(record));
  const input = new Uint8Array(bytes.length + 1);
  input.set(bytes, 1);
  return sha256(input);
}
export function libraryBranch(left: Uint8Array, right: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(65);
  bytes[0] = 1;
  bytes.set(left, 1);
  bytes.set(right, 33);
  return sha256(bytes);
}
export function createLibraryWitness(
  records: readonly LibraryRecord[],
  index: number,
  full: LibraryManifest,
): LibraryWitness {
  if (!Number.isInteger(index) || index < 0 || index >= records.length)
    throw new Error('Invalid library record index');
  const siblings: string[] = [];
  let position = index;
  let hashes = records.map(libraryLeaf);
  while (hashes.length > 1) {
    siblings.push(bytesToHex(hashes[position ^ 1] ?? hashes[position]!));
    const next: Uint8Array[] = [];
    for (let i = 0; i < hashes.length; i += 2)
      next.push(libraryBranch(hashes[i]!, hashes[i + 1] ?? hashes[i]!));
    hashes = next;
    position = Math.floor(position / 2);
  }
  const shard = records[index]![0] % manifest.shardCount;
  const shardSiblings: string[] = [];
  let shardPosition = shard;
  hashes = full.species.map((entry, index) => libraryShardLeaf(index, entry.count, entry.root));
  while (hashes.length > 1) {
    shardSiblings.push(bytesToHex(hashes[shardPosition ^ 1]!));
    const next: Uint8Array[] = [];
    for (let i = 0; i < hashes.length; i += 2) next.push(libraryBranch(hashes[i]!, hashes[i + 1]!));
    hashes = next;
    shardPosition = Math.floor(shardPosition / 2);
  }
  return freezeLibraryWitness({
    version: manifest.version,
    record: records[index]!,
    index,
    siblings,
    count: records.length,
    shardSiblings,
  });
}
function libraryShardLeaf(index: number, count: number, root: string): Uint8Array {
  const bytes = utf8.encode(JSON.stringify([index, count, root]));
  const input = new Uint8Array(bytes.length + 1);
  input[0] = 2;
  input.set(bytes, 1);
  return sha256(input);
}
export function freezeLibraryWitness(witness: LibraryWitness): LibraryWitness {
  const [id, scientificName, name, aliases, lineage] = witness.record;
  const record: LibraryRecord = Object.freeze([
    id,
    scientificName,
    name,
    Object.freeze([...aliases]),
    Object.freeze(lineage.map((node) => Object.freeze([...node]) as typeof node)),
  ]);
  return Object.freeze({
    ...witness,
    record,
    siblings: Object.freeze([...witness.siblings]),
    shardSiblings: Object.freeze([...witness.shardSiblings]),
  });
}
export function verifyLibraryWitness(value: unknown): value is LibraryWitness {
  if (!value || typeof value !== 'object') return false;
  const witness = value as LibraryWitness;
  const record = witness.record;
  if (witness.version !== manifest.version || !Array.isArray(record) || record.length !== 5)
    return false;
  const [id, scientificName, name, aliases, lineage] = record;
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    typeof scientificName !== 'string' ||
    (name !== null && typeof name !== 'string') ||
    !Array.isArray(aliases) ||
    !aliases.every((alias) => typeof alias === 'string') ||
    !Array.isArray(lineage) ||
    lineage.length < 2 ||
    lineage.length > 7 ||
    lineage[0]?.[0] !== 1 ||
    lineage[0]?.[1] !== 0 ||
    lineage.at(-1)?.[0] !== id ||
    lineage.at(-1)?.[1] !== 6
  )
    return false;
  let rank = -1;
  for (const node of lineage) {
    if (
      !Array.isArray(node) ||
      node.length !== 3 ||
      !Number.isSafeInteger(node[0]) ||
      node[0] <= 0 ||
      !Number.isInteger(node[1]) ||
      node[1] <= rank ||
      node[1] > 6 ||
      typeof node[2] !== 'string'
    )
      return false;
    rank = node[1];
  }
  const count = witness.count;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 10000 ||
    !Number.isInteger(witness.index) ||
    witness.index < 0 ||
    witness.index >= count ||
    !Array.isArray(witness.siblings) ||
    witness.siblings.length !== Math.ceil(Math.log2(count)) ||
    !Array.isArray(witness.shardSiblings) ||
    witness.shardSiblings.length !== Math.log2(manifest.shardCount)
  )
    return false;
  try {
    let hash = libraryLeaf(record);
    let position = witness.index;
    for (const sibling of witness.siblings) {
      if (typeof sibling !== 'string' || !/^[a-f0-9]{64}$/.test(sibling)) return false;
      const other = hexToBytes(sibling);
      hash = position % 2 === 0 ? libraryBranch(hash, other) : libraryBranch(other, hash);
      position = Math.floor(position / 2);
    }
    const shard = id % manifest.shardCount;
    hash = libraryShardLeaf(shard, count, bytesToHex(hash));
    position = shard;
    for (const sibling of witness.shardSiblings) {
      if (typeof sibling !== 'string' || !/^[a-f0-9]{64}$/.test(sibling)) return false;
      hash =
        position % 2 === 0
          ? libraryBranch(hash, hexToBytes(sibling))
          : libraryBranch(hexToBytes(sibling), hash);
      position = Math.floor(position / 2);
    }
    return bytesToHex(hash) === manifest.root;
  } catch {
    return false;
  }
}
export function libraryAnimal(witness: LibraryWitness): Animal {
  const [id, scientificName, name, aliases, lineage] = witness.record;
  return {
    id: String(id),
    scientificName,
    name: name ?? scientificName,
    aliases,
    lineage: lineage.map((node) => String(node[0])),
    difficulty: 'hard',
  };
}
export function getGuessedAnimal(state: KinshipPlayState, id: string): Animal {
  const witness = state.guesses.find((guess) => guess.animalId === id)?.witness;
  return witness ? libraryAnimal(witness) : getAnimal(id);
}
