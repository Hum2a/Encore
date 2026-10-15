import type { GlyphMark } from './types.js';

/** On-screen key state: a single mark, or conflict across unsolved boards. */
export type KeyboardKeyState = GlyphMark | 'conflict';

type BoardMarks = { readonly marks: readonly (readonly GlyphMark[])[] };
type BoardWithSolved = BoardMarks & { readonly solved: boolean };

/**
 * Two-pass letter marks: lock correct positions first, then assign present
 * from remaining answer counts. Public-domain Mastermind-style marking.
 */
export function markGuess(guess: string, answer: string): GlyphMark[] {
  const n = guess.length;
  if (answer.length !== n) {
    throw new Error('Guess and answer length must match');
  }
  const result: GlyphMark[] = Array.from({ length: n }, () => 'absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < n; i++) {
    const g = guess[i]!;
    const a = answer[i]!;
    if (g === a) {
      result[i] = 'correct';
    } else {
      remaining[a] = (remaining[a] ?? 0) + 1;
    }
  }

  for (let i = 0; i < n; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i]!;
    const left = remaining[ch] ?? 0;
    if (left > 0) {
      result[i] = 'present';
      remaining[ch] = left - 1;
    }
  }

  return result;
}

export function keyboardPriority(current: GlyphMark | undefined, next: GlyphMark): GlyphMark {
  const rank: Record<GlyphMark, number> = { absent: 0, present: 1, correct: 2 };
  if (!current) return next;
  return rank[next] > rank[current] ? next : current;
}

/** Best mark per letter across the given boards (optimistic merge). */
export function keyboardMarks(
  guesses: readonly string[],
  boards: readonly BoardMarks[],
): Record<string, GlyphMark> {
  const out: Record<string, GlyphMark> = {};
  for (const board of boards) {
    for (let r = 0; r < board.marks.length; r++) {
      const word = guesses[r];
      const row = board.marks[r];
      if (!word || !row) continue;
      for (let i = 0; i < word.length; i++) {
        const ch = word[i]!;
        const mark = row[i];
        if (!mark) continue;
        out[ch] = keyboardPriority(out[ch], mark);
      }
    }
  }
  return out;
}

/**
 * Keyboard key states for multi-board play. When a letter's best mark on one
 * unsolved board disagrees with another (e.g. correct vs absent), the key is
 * `conflict`. Solved boards do not participate in conflict detection; letters
 * seen only on solved boards keep their optimistic best mark.
 */
export function keyboardKeyStates(
  guesses: readonly string[],
  boards: readonly BoardWithSolved[],
): Record<string, KeyboardKeyState> {
  const unsolved = boards.filter((b) => !b.solved);
  const out: Record<string, KeyboardKeyState> = {};

  if (unsolved.length >= 2) {
    const perBoard = unsolved.map((board) => keyboardMarks(guesses, [board]));
    const letters = new Set<string>();
    for (const marks of perBoard) {
      for (const ch of Object.keys(marks)) letters.add(ch);
    }
    for (const ch of letters) {
      const distinct = new Set<GlyphMark>();
      for (const marks of perBoard) {
        const mark = marks[ch];
        if (mark) distinct.add(mark);
      }
      if (distinct.size > 1) {
        out[ch] = 'conflict';
      } else {
        const only = distinct.values().next().value;
        if (only) out[ch] = only;
      }
    }
  } else if (unsolved.length === 1) {
    Object.assign(out, keyboardMarks(guesses, unsolved));
  }

  // Letters marked only on solved boards (or classic single-board) still show.
  const fallback = keyboardMarks(guesses, boards);
  for (const [ch, mark] of Object.entries(fallback)) {
    if (!(ch in out)) out[ch] = mark;
  }
  return out;
}
