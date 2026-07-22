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

import { canonicalEdge, sortWaypoints } from './grid.js';
import type { ZipPuzzle } from './types.js';
import { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';

export function encode(puzzle: ZipPuzzle): string {
  const parts: number[] = [GENERATOR_VERSION];
  parts.push(...encodeVarint(puzzle.rows));
  parts.push(...encodeVarint(puzzle.cols));

  const waypoints = sortWaypoints(puzzle.waypoints);
  parts.push(...encodeVarint(waypoints.length));
  for (const wp of waypoints) {
    parts.push(...encodeVarint(wp.cell));
    parts.push(...encodeVarint(wp.label));
  }

  const walls = [...puzzle.walls]
    .map((w) => canonicalEdge(w.a, w.b))
    .sort((a, b) => a.a - b.a || a.b - b.b);
  parts.push(...encodeVarint(walls.length));
  for (const w of walls) {
    parts.push(...encodeVarint(w.a));
    parts.push(...encodeVarint(w.b));
  }

  return toBase64Url(new Uint8Array(parts));
}

export function decode(encoded: string): ZipPuzzle {
  const bytes = fromBase64Url(encoded);
  let offset = 0;

  const read = (): number => {
    const { value, next } = decodeVarint(bytes, offset);
    offset = next;
    return value;
  };

  const version = read();
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION) {
    throw new Error(`Unsupported Zip puzzle version: ${version}`);
  }

  const rows = read();
  const cols = read();
  const wpCount = read();
  const waypoints = [];
  for (let i = 0; i < wpCount; i++) {
    waypoints.push({ cell: read(), label: read() });
  }

  const wallCount = read();
  const walls = [];
  for (let i = 0; i < wallCount; i++) {
    walls.push(canonicalEdge(read(), read()));
  }

  return {
    rows,
    cols,
    waypoints: sortWaypoints(waypoints),
    walls,
    version,
  };
}
