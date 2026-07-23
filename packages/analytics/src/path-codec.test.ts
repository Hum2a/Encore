import { describe, expect, it } from 'vitest';
import { decodePlayPath, deltaDecode, deltaEncode, encodePlayPath } from './path-codec.js';

describe('path codec', () => {
  it('round-trips delta encode', () => {
    const cells = [
      { r: 0, c: 0 },
      { r: 0, c: 1 },
      { r: 1, c: 1 },
      { r: 2, c: 1 },
    ];
    expect(deltaDecode(deltaEncode(cells))).toEqual(cells);
  });

  it('round-trips gzip path blob', async () => {
    const cells = Array.from({ length: 40 }, (_, i) => ({ r: Math.floor(i / 6), c: i % 6 }));
    const blob = await encodePlayPath(cells);
    expect(blob.byteLength).toBeGreaterThan(0);
    expect(await decodePlayPath(blob)).toEqual(cells);
  });
});
