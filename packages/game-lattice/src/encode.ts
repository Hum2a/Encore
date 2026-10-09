import {
  CELL_COUNT,
  GENERATOR_VERSION,
  MIN_DECODE_VERSION,
  SIZE,
  type LatticePuzzle,
} from './types.js';

/** Compact: L1| then 36 chars 0-6 for givens. */
export function encode(puzzle: LatticePuzzle): string {
  const body = puzzle.givens.map((g) => String(g)).join('');
  return `L${puzzle.version}|${body}`;
}

export function decode(encoded: string): LatticePuzzle {
  const m = /^L(\d+)\|([0-6]{36})$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Lattice puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Lattice version ${version}`);
  }
  const givens = m[2]!.split('').map((c) => Number(c));
  if (givens.length !== CELL_COUNT) throw new Error('Invalid Lattice length');
  return { version, size: SIZE, givens };
}
