import { gunzipBytes, gzipBytes, utf8Decode, utf8Encode } from './compress.js';

export type PathCell = { r: number; c: number };

export const PATH_CODEC_VERSION = 1;

/** Delta-encode path cells to a flat int array: [r0,c0, dr1,dc1, ...]. */
export function deltaEncode(cells: PathCell[]): number[] {
  if (cells.length === 0) return [];
  const out: number[] = [cells[0]!.r, cells[0]!.c];
  for (let i = 1; i < cells.length; i++) {
    out.push(cells[i]!.r - cells[i - 1]!.r, cells[i]!.c - cells[i - 1]!.c);
  }
  return out;
}

export function deltaDecode(flat: number[]): PathCell[] {
  if (flat.length < 2) return [];
  const cells: PathCell[] = [{ r: flat[0]!, c: flat[1]! }];
  for (let i = 2; i < flat.length; i += 2) {
    const prev = cells[cells.length - 1]!;
    cells.push({ r: prev.r + flat[i]!, c: prev.c + flat[i + 1]! });
  }
  return cells;
}

export async function encodePlayPath(cells: PathCell[]): Promise<Uint8Array> {
  const payload = JSON.stringify({ v: PATH_CODEC_VERSION, d: deltaEncode(cells) });
  return gzipBytes(utf8Encode(payload));
}

export async function decodePlayPath(bytes: Uint8Array): Promise<PathCell[]> {
  const json = utf8Decode(await gunzipBytes(bytes));
  const parsed = JSON.parse(json) as { v?: number; d?: number[] };
  if (!Array.isArray(parsed.d)) return [];
  return deltaDecode(parsed.d);
}
