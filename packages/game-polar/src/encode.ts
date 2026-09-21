import {
  cellCount,
  GENERATOR_VERSION,
  MIN_DECODE_VERSION,
  type PolarPuzzle,
  type PolarSize,
} from './types.js';

/** Compact: P1|6| then size*size chars of 0, 1, or 2. */
export function encode(puzzle: PolarPuzzle): string {
  const body = puzzle.givens.map((g) => String(g)).join('');
  return `P${puzzle.version}|${puzzle.size}|${body}`;
}

export function decode(encoded: string): PolarPuzzle {
  const m = /^P(\d+)\|(6|8)\|([012]+)$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Polar puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Polar version ${version}`);
  }
  const size = Number(m[2]) as PolarSize;
  const givens = m[3]!.split('').map((c) => Number(c));
  if (givens.length !== cellCount(size)) throw new Error('Invalid Polar length');
  return { version, size, givens };
}
