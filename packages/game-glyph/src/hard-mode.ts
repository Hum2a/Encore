import type { GlyphMark } from './types.js';

export type HardModeBoardHints = {
  /** Locked correct letters by slot; empty string when unlocked. */
  readonly requiredCorrect: readonly string[];
  /** Minimum present-letter counts that must still appear somewhere. */
  readonly requiredPresent: Readonly<Record<string, number>>;
};

/** First hard-mode rule the draft breaks (for coaching copy). */
export type HardModeViolation =
  | { readonly kind: 'correct'; readonly letter: string; readonly slot: number }
  | { readonly kind: 'present'; readonly letter: string };

type BoardMarks = {
  readonly marks: readonly (readonly GlyphMark[])[];
  readonly solved: boolean;
};

/** Collect green locks and present minima for one unsolved board. */
export function hardModeHintsForBoard(
  wordLength: number,
  guesses: readonly string[],
  board: BoardMarks,
): HardModeBoardHints | null {
  if (board.solved) return null;

  const requiredCorrect: string[] = Array.from({ length: wordLength }, () => '');
  const requiredPresent: Record<string, number> = {};

  for (let r = 0; r < board.marks.length; r++) {
    const word = guesses[r];
    const row = board.marks[r];
    if (!word || !row) continue;
    const rowPresent: Record<string, number> = {};
    for (let i = 0; i < row.length; i++) {
      const mark = row[i]!;
      const ch = word[i]!;
      if (mark === 'correct') {
        requiredCorrect[i] = ch;
      } else if (mark === 'present') {
        rowPresent[ch] = (rowPresent[ch] ?? 0) + 1;
      }
    }
    for (const [ch, n] of Object.entries(rowPresent)) {
      requiredPresent[ch] = Math.max(requiredPresent[ch] ?? 0, n);
    }
  }

  return { requiredCorrect, requiredPresent };
}

/**
 * Present letters that are not yet satisfied by the draft (typed letters only;
 * correct-slot ghosts do not count until typed).
 */
export function unmetPresentLetters(
  draft: string,
  requiredPresent: Readonly<Record<string, number>>,
): string[] {
  const used: Record<string, number> = {};
  for (const ch of draft) {
    used[ch] = (used[ch] ?? 0) + 1;
  }
  const unmet: string[] = [];
  for (const [ch, n] of Object.entries(requiredPresent)) {
    const have = used[ch] ?? 0;
    for (let i = have; i < n; i++) unmet.push(ch);
  }
  unmet.sort();
  return unmet;
}

/** First violation across unsolved boards, or null when the draft is legal. */
export function findHardModeViolation(
  draft: string,
  guesses: readonly string[],
  boards: readonly BoardMarks[],
): HardModeViolation | null {
  for (const board of boards) {
    const hints = hardModeHintsForBoard(draft.length, guesses, board);
    if (!hints) continue;

    for (let i = 0; i < hints.requiredCorrect.length; i++) {
      const need = hints.requiredCorrect[i];
      if (need && draft[i] !== need) {
        return { kind: 'correct', letter: need, slot: i + 1 };
      }
    }

    const unmet = unmetPresentLetters(draft, hints.requiredPresent);
    if (unmet[0]) {
      return { kind: 'present', letter: unmet[0] };
    }
  }
  return null;
}

/** Hard mode: reuse every revealed correct letter in place and every present letter. */
export function violatesHardMode(
  draft: string,
  guesses: readonly string[],
  boards: readonly BoardMarks[],
): boolean {
  return findHardModeViolation(draft, guesses, boards) !== null;
}
