import { GLYPH_DRILL_IDS, type GlyphDrillId, type GlyphMark } from '@encore/game-glyph';

/** Public-domain English letter order. Display hint only; not a word list. */
export const LETTER_FREQUENCY = 'ETAOINSHRDLCUMWFGYPBVKJXQZ';

export const GLYPH_DRILL_BEST_KEY = 'encore:glyph-drill-best';

const MARK_HELP: Record<GlyphMark, number> = { correct: 2, present: 1, absent: 0 };

export type LetterGuessSpeed = 'normal' | 'fast' | 'turbo';

export function parseLetterGuessSpeed(raw: string | null | undefined): LetterGuessSpeed {
  if (raw === 'fast' || raw === 'turbo') return raw;
  return 'normal';
}

/** Flip clock: reduced motion wins, then any existing fast/turbo speed pref. */
export function letterGuessFlipTiming(opts: {
  readonly reducedMotion: boolean;
  readonly speed: LetterGuessSpeed;
  readonly durationMs?: number;
  readonly staggerMs?: number;
}): { readonly durationMs: number; readonly staggerMs: number } {
  if (opts.reducedMotion) return { durationMs: 0, staggerMs: 0 };
  const scale = opts.speed === 'turbo' ? 0.25 : opts.speed === 'fast' ? 0.5 : 1;
  const duration = opts.durationMs ?? 450;
  const stagger = opts.staggerMs ?? 80;
  return {
    durationMs: Math.round(duration * scale),
    staggerMs: Math.round(stagger * scale),
  };
}

/**
 * Classic loss only: up to five common letters that were never marked
 * correct or present. Null while playing, and null for multi-board or siblings.
 */
export function classicLossFrequencyLine(opts: {
  readonly boardCount: number;
  readonly status: string;
  readonly scaffold: boolean;
  readonly constraint: boolean;
  readonly guesses: readonly string[];
  readonly marks: readonly (readonly GlyphMark[])[] | undefined;
}): string | null {
  if (opts.boardCount !== 1 || opts.status !== 'lost') return null;
  if (opts.scaffold || opts.constraint) return null;
  const placed = new Set<string>();
  const marks = opts.marks ?? [];
  for (let r = 0; r < marks.length; r++) {
    const word = opts.guesses[r] ?? '';
    const row = marks[r] ?? [];
    for (let i = 0; i < row.length; i++) {
      const mark = row[i];
      const ch = word[i];
      if (ch && (mark === 'correct' || mark === 'present')) placed.add(ch);
    }
  }
  const open: string[] = [];
  for (const ch of LETTER_FREQUENCY) {
    if (placed.has(ch)) continue;
    open.push(ch);
    if (open.length === 5) break;
  }
  if (open.length === 0) return null;
  return `Common letters still open: ${open.join(', ')}`;
}

type RepeatBoard = {
  readonly solved: boolean;
  readonly marks: readonly (readonly GlyphMark[])[];
};

/**
 * Letters known to be in an unsolved word whose count can still be two.
 * A grey copy of the same letter in one guess proves the count is lower.
 */
export function lettersThatCanRepeat(
  guesses: readonly string[],
  boards: readonly RepeatBoard[],
): ReadonlySet<string> {
  const pool = boards.some((b) => !b.solved) ? boards.filter((b) => !b.solved) : boards;
  const out = new Set<string>();
  for (const board of pool) {
    const letters = new Set<string>();
    for (const word of guesses) {
      for (const ch of word) letters.add(ch);
    }
    for (const ch of letters) {
      let min = 0;
      let exact: number | null = null;
      for (let r = 0; r < board.marks.length; r++) {
        const word = guesses[r] ?? '';
        const row = board.marks[r] ?? [];
        let count = 0;
        let nonAbsent = 0;
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== ch) continue;
          count += 1;
          if (row[i] !== 'absent') nonAbsent += 1;
        }
        if (count === 0) continue;
        if (nonAbsent > min) min = nonAbsent;
        const absentCount = count - nonAbsent;
        if (absentCount > 0) {
          exact = exact == null ? nonAbsent : Math.min(exact, nonAbsent);
        }
      }
      const max = exact ?? Number.POSITIVE_INFINITY;
      if (min >= 1 && max >= 2) out.add(ch);
    }
  }
  return out;
}

/** Duo only. Null when the latest guess helped both boards equally. */
export function duoGuessHelpLine(
  boards: readonly { readonly marks: readonly (readonly GlyphMark[])[] }[],
): string | null {
  if (boards.length !== 2) return null;
  const left = boards[0]?.marks;
  const right = boards[1]?.marks;
  if (!left?.length || !right?.length) return null;
  if (left.length !== right.length) {
    return left.length > right.length
      ? 'This guess helped board A more than B'
      : 'This guess helped board B more than A';
  }
  const score = (row: readonly GlyphMark[]) => row.reduce((sum, mark) => sum + MARK_HELP[mark], 0);
  const a = score(left[left.length - 1] ?? []);
  const b = score(right[right.length - 1] ?? []);
  if (a === b) return null;
  return a > b ? 'This guess helped board A more than B' : 'This guess helped board B more than A';
}

/** Next or previous unsolved board, wrapping. Null when every board is solved. */
export function jumpUnsolvedIndex(
  boards: readonly { readonly solved: boolean }[],
  current: number | null,
  direction: 1 | -1,
): number | null {
  const open: number[] = [];
  for (let i = 0; i < boards.length; i++) {
    if (!boards[i]?.solved) open.push(i);
  }
  if (open.length === 0) return null;
  if (current == null || !open.includes(current)) {
    return direction === 1 ? open[0]! : open[open.length - 1]!;
  }
  const pos = open.indexOf(current);
  return open[(pos + direction + open.length) % open.length]!;
}

type BestStorage = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(): BestStorage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function readDrillBests(
  storage: BestStorage | null = safeStorage(),
): Partial<Record<GlyphDrillId, number>> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(GLYPH_DRILL_BEST_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Partial<Record<GlyphDrillId, number>> = {};
    const record = parsed as Record<string, unknown>;
    for (const id of GLYPH_DRILL_IDS) {
      const n = record[id];
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) out[id] = n;
    }
    return out;
  } catch {
    return {};
  }
}

/** Keeps the lowest guess count per drill id. Returns the stored best. */
export function recordDrillBest(
  id: GlyphDrillId,
  guesses: number,
  storage: BestStorage | null = safeStorage(),
): number | null {
  if (!storage || !Number.isInteger(guesses) || guesses < 1) return null;
  const bests = readDrillBests(storage);
  const prev = bests[id];
  if (prev != null && prev <= guesses) return prev;
  storage.setItem(GLYPH_DRILL_BEST_KEY, JSON.stringify({ ...bests, [id]: guesses }));
  return guesses;
}

export const CONSTRAINT_GLOSSARY: readonly { readonly kind: string; readonly text: string }[] = [
  { kind: 'starts-vowel', text: 'Starts with a vowel: the first letter is A, E, I, O, or U.' },
  { kind: 'starts-consonant', text: 'Starts with a consonant: the first letter is not a vowel.' },
  { kind: 'ends-vowel', text: 'Ends with a vowel: the last letter is A, E, I, O, or U.' },
  { kind: 'ends-consonant', text: 'Ends with a consonant: the last letter is not a vowel.' },
  { kind: 'no-repeats', text: 'No repeated letters: each letter appears once.' },
  { kind: 'has-repeats', text: 'Has a repeated letter: one letter appears more than once.' },
  { kind: 'contains-vowel', text: 'Contains vowel: that vowel is somewhere in the word.' },
  { kind: 'letter-present', text: 'Letter present: that consonant is somewhere in the word.' },
];
