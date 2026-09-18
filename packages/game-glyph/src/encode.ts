import { GENERATOR_VERSION, MIN_DECODE_VERSION, type GlyphPuzzle } from './types.js';

/** Compact: G{version}|{wordLength}|{boardCount}|{maxGuesses}|{guessListVersion}|ANS,ANS */
export function encode(puzzle: GlyphPuzzle): string {
  return `G${puzzle.version}|${puzzle.wordLength}|${puzzle.boardCount}|${puzzle.maxGuesses}|${puzzle.guessListVersion}|${puzzle.answers.join(',')}`;
}

export function decode(encoded: string): GlyphPuzzle {
  const m = /^G(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|([A-Z,]+)$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Glyph puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Glyph version ${version}`);
  }
  const wordLength = Number(m[2]);
  const boardCount = Number(m[3]);
  const maxGuesses = Number(m[4]);
  const guessListVersion = Number(m[5]);
  const answers = m[6]!.split(',').filter(Boolean);
  if (answers.length !== boardCount) {
    throw new Error('Glyph answer count does not match boardCount');
  }
  for (const word of answers) {
    if (word.length !== wordLength) throw new Error('Glyph answer length mismatch');
  }
  return { version, wordLength, boardCount, maxGuesses, answers, guessListVersion };
}
