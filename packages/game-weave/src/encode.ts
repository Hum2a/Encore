import type { WeavePuzzle } from './types.js';
import { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';
import { canonicalEdge } from './grid.js';

function encodeVarint(n: number): number[] {
  if (n < 0) throw new RangeError('varint must be non-negative');
  const out: number[] = [];
  let v = n;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
  return out;
}

function decodeVarint(bytes: Uint8Array, offset: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let i = offset;
  while (i < bytes.length) {
    const b = bytes[i]!;
    value |= (b & 0x7f) << shift;
    i++;
    if ((b & 0x80) === 0) return { value, next: i };
    shift += 7;
    if (shift > 35) throw new Error('varint overflow');
  }
  throw new Error('truncated varint');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array {
  const pad = encoded.length % 4 === 0 ? '' : '='.repeat(4 - (encoded.length % 4));
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)!;
  return out;
}

function assertValidPuzzleShape(puzzle: WeavePuzzle): void {
  const { rows, cols, letters, words, walls } = puzzle;
  if (rows < 2 || cols < 2 || rows > 12 || cols > 12) {
    throw new Error(`Invalid Weave grid size ${rows}x${cols}`);
  }
  const n = rows * cols;
  if (letters.length !== n) throw new Error('letters length mismatch');
  if (!/^[A-Z]+$/.test(letters)) throw new Error('letters must be A–Z');
  if (words.length < 1) throw new Error('Weave needs at least one word');
  let total = 0;
  for (const w of words) {
    if (!/^[A-Z]+$/.test(w) || w.length < 2) throw new Error(`bad word ${w}`);
    total += w.length;
  }
  if (total !== n) throw new Error('word lengths must cover the grid');
  for (const w of walls) {
    if (w.a < 0 || w.b < 0 || w.a >= n || w.b >= n || w.a === w.b) {
      throw new Error(`Invalid wall ${w.a}-${w.b}`);
    }
  }
}

export function encode(puzzle: WeavePuzzle): string {
  assertValidPuzzleShape(puzzle);
  const version =
    puzzle.version >= MIN_DECODE_VERSION && puzzle.version <= GENERATOR_VERSION
      ? puzzle.version
      : GENERATOR_VERSION;
  const parts: number[] = [version];
  parts.push(...encodeVarint(puzzle.rows));
  parts.push(...encodeVarint(puzzle.cols));
  for (let i = 0; i < puzzle.letters.length; i++) {
    parts.push(puzzle.letters.charCodeAt(i)!);
  }
  parts.push(...encodeVarint(puzzle.words.length));
  for (const word of puzzle.words) {
    parts.push(...encodeVarint(word.length));
    for (let i = 0; i < word.length; i++) parts.push(word.charCodeAt(i)!);
  }
  parts.push(...encodeVarint(puzzle.walls.length));
  for (const w of puzzle.walls) {
    const e = canonicalEdge(w.a, w.b);
    parts.push(...encodeVarint(e.a));
    parts.push(...encodeVarint(e.b));
  }
  return toBase64Url(Uint8Array.from(parts));
}

export function decode(encoded: string): WeavePuzzle {
  const bytes = fromBase64Url(encoded);
  let i = 0;
  const version = bytes[i++]!;
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION) {
    throw new Error(`Unsupported Weave encoding version ${version}`);
  }
  const rowsDec = decodeVarint(bytes, i);
  i = rowsDec.next;
  const colsDec = decodeVarint(bytes, i);
  i = colsDec.next;
  const rows = rowsDec.value;
  const cols = colsDec.value;
  const n = rows * cols;
  let letters = '';
  for (let c = 0; c < n; c++) {
    letters += String.fromCharCode(bytes[i++]!);
  }
  const wordCountDec = decodeVarint(bytes, i);
  i = wordCountDec.next;
  const words: string[] = [];
  for (let w = 0; w < wordCountDec.value; w++) {
    const lenDec = decodeVarint(bytes, i);
    i = lenDec.next;
    let word = '';
    for (let c = 0; c < lenDec.value; c++) word += String.fromCharCode(bytes[i++]!);
    words.push(word);
  }
  const wallCountDec = decodeVarint(bytes, i);
  i = wallCountDec.next;
  const walls = [];
  for (let w = 0; w < wallCountDec.value; w++) {
    const aDec = decodeVarint(bytes, i);
    i = aDec.next;
    const bDec = decodeVarint(bytes, i);
    i = bDec.next;
    walls.push(canonicalEdge(aDec.value, bDec.value));
  }
  const puzzle: WeavePuzzle = { rows, cols, letters, words, walls, version };
  assertValidPuzzleShape(puzzle);
  return puzzle;
}
