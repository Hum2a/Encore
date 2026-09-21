import { GENERATOR_VERSION, MIN_DECODE_VERSION, WORD_LENGTH, type RungPuzzle } from './types.js';

/** R1|COLD|WARM|4 - ends and length only. Middles stay out of the encoding. */
export function encode(puzzle: RungPuzzle): string {
  return `R${puzzle.version}|${puzzle.start}|${puzzle.end}|${puzzle.length}`;
}

export function decode(encoded: string): RungPuzzle {
  const m = /^R(\d+)\|([A-Z]{4})\|([A-Z]{4})\|([3-5])$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Rung puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Rung version ${version}`);
  }
  const start = m[2]!;
  const end = m[3]!;
  if (start.length !== WORD_LENGTH || end.length !== WORD_LENGTH || start === end) {
    throw new Error('Invalid Rung ends');
  }
  return { version, start, end, length: Number(m[4]) };
}
