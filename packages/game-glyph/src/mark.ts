import type { GlyphMark } from './types.js';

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

export function keyboardMarks(
  guesses: readonly string[],
  boards: readonly { marks: readonly (readonly GlyphMark[])[] }[],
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
