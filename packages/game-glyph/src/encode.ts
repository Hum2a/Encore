import { constraintCodes, parseConstraintCodes } from './constraint.js';
import { GENERATOR_VERSION, MIN_DECODE_VERSION, type GlyphPuzzle } from './types.js';

/**
 * Compact: G{version}|{wordLength}|{boardCount}|{maxGuesses}|{guessListVersion}|ANS,ANS
 * Optional Scaffold suffix: |REV where REV is wordLength chars, `.` = unknown slot.
 * Optional Constraint suffix: |C:id+id+... (seeded reveal order).
 */
export function encode(puzzle: GlyphPuzzle): string {
  const base = `G${puzzle.version}|${puzzle.wordLength}|${puzzle.boardCount}|${puzzle.maxGuesses}|${puzzle.guessListVersion}|${puzzle.answers.join(',')}`;
  let out = base;
  if (puzzle.revealed) {
    if (puzzle.revealed.length !== puzzle.wordLength) {
      throw new Error('Glyph revealed length mismatch');
    }
    const rev = puzzle.revealed.map((ch) => (ch ? ch : '.')).join('');
    out = `${out}|${rev}`;
  }
  if (puzzle.constraints && puzzle.constraints.length > 0) {
    out = `${out}|C:${constraintCodes(puzzle.constraints)}`;
  }
  return out;
}

export function decode(encoded: string): GlyphPuzzle {
  const m =
    /^G(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|([A-Z,]+)(?:\|(?!C:)([A-Z.]+))?(?:\|C:([A-Za-z0-9:+]+))?$/.exec(
      encoded.trim(),
    );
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
  const revRaw = m[7];
  let revealed: string[] | undefined;
  if (revRaw != null) {
    if (revRaw.length !== wordLength) {
      throw new Error('Glyph revealed length mismatch');
    }
    revealed = [...revRaw].map((ch) => (ch === '.' ? '' : ch));
    if (boardCount === 1) {
      const answer = answers[0]!;
      for (let i = 0; i < revealed.length; i++) {
        const ch = revealed[i]!;
        if (ch && answer[i] !== ch) {
          throw new Error('Glyph revealed letter does not match answer');
        }
      }
    }
  }
  const codes = m[8];
  let constraints: ReturnType<typeof parseConstraintCodes> | undefined;
  if (codes != null) {
    if (boardCount !== 1) {
      throw new Error('Glyph constraints require a single board');
    }
    const parsed = parseConstraintCodes(codes, answers[0]!);
    if (parsed == null) {
      throw new Error('Glyph constraint codes do not match answer');
    }
    constraints = parsed;
  }
  return {
    version,
    wordLength,
    boardCount,
    maxGuesses,
    answers,
    guessListVersion,
    ...(revealed ? { revealed } : {}),
    ...(constraints && constraints.length > 0 ? { constraints } : {}),
  };
}
