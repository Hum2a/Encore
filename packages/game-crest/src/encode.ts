import {
  cellCount,
  GENERATOR_VERSION,
  MIN_DECODE_VERSION,
  type CrestPuzzle,
  type CrestSize,
} from './types.js';

/** Compact: C1|8| then size*size chars of 0 or 1. */
export function encode(puzzle: CrestPuzzle): string {
  return `C${puzzle.version}|${puzzle.size}|${puzzle.givens.join('')}`;
}

export function decode(encoded: string): CrestPuzzle {
  const m = /^C(\d+)\|(5|6|8)\|([01]+)$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Crest puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Crest version ${version}`);
  }
  const size = Number(m[2]) as CrestSize;
  const givens = m[3]!.split('').map((c) => Number(c));
  if (givens.length !== cellCount(size)) throw new Error('Invalid Crest length');
  return { version, size, givens };
}
