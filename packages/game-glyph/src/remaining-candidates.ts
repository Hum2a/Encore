import { VALIDITY_WORDS } from './dictionary/lists.js';
import { markGuess } from './mark.js';
import type { GlyphBoardState, GlyphMark, GlyphPlayState } from './types.js';

/** Max words listed in the result UI; total count is still reported. */
export const REMAINING_CANDIDATES_DISPLAY_CAP = 30;

export type RemainingCandidatesBoard = {
  readonly boardIndex: number;
  /** Full filtered list (VALIDITY_WORDS order). */
  readonly words: readonly string[];
  readonly total: number;
};

export type RemainingCandidatesResult = {
  readonly boards: readonly RemainingCandidatesBoard[];
};

export type RemainingCandidatesOptions = {
  /**
   * When true, also return pools after a win (practice learning).
   * Ignored while `status === 'playing'` - mid-run spoilers stay off.
   */
  readonly afterWin?: boolean;
  /** Override dictionary (tests). Defaults to VALIDITY_WORDS. */
  readonly words?: readonly string[];
};

/**
 * True when `candidate` would produce the same marks as the board for every
 * submitted guess. Pure Mastermind consistency check - no answer leak.
 */
export function wordConsistentWithBoard(
  candidate: string,
  guesses: readonly string[],
  board: { readonly marks: readonly (readonly GlyphMark[])[] },
): boolean {
  for (let r = 0; r < board.marks.length; r++) {
    const guess = guesses[r];
    const expected = board.marks[r];
    if (!guess || !expected) continue;
    const actual = markGuess(guess, candidate);
    if (actual.length !== expected.length) return false;
    for (let i = 0; i < expected.length; i++) {
      if (actual[i] !== expected[i]) return false;
    }
  }
  return true;
}

/** Filter a word list against one board's mark history. */
export function filterRemainingCandidates(
  guesses: readonly string[],
  board: GlyphBoardState,
  words: readonly string[] = VALIDITY_WORDS,
): string[] {
  return words.filter((w) => wordConsistentWithBoard(w, guesses, board));
}

/**
 * Slice for UI: first `cap` words plus whether more remain.
 * Callers still show `total` from the full filter.
 */
export function capRemainingCandidates(
  words: readonly string[],
  cap: number = REMAINING_CANDIDATES_DISPLAY_CAP,
): { readonly shown: readonly string[]; readonly truncated: boolean } {
  if (words.length <= cap) {
    return { shown: words, truncated: false };
  }
  return { shown: words.slice(0, cap), truncated: true };
}

/**
 * Educational post-mortem pools per board.
 *
 * - `playing` → empty (never mid-run spoilers on official daily).
 * - `lost` → always filled.
 * - `won` → filled only when `afterWin` is true (practice).
 *
 * Solved boards are omitted on a loss (focus on boards still open). On a win
 * with `afterWin`, every board is included.
 */
export function remainingCandidates(
  state: GlyphPlayState,
  options?: RemainingCandidatesOptions,
): RemainingCandidatesResult {
  if (state.status === 'playing') {
    return { boards: [] };
  }
  if (state.status === 'won' && !options?.afterWin) {
    return { boards: [] };
  }

  const dict = options?.words ?? VALIDITY_WORDS;
  const includeSolved = state.status === 'won';
  const boards: RemainingCandidatesBoard[] = [];

  for (let i = 0; i < state.boards.length; i++) {
    const board = state.boards[i]!;
    if (!includeSolved && board.solved) continue;
    const words = filterRemainingCandidates(state.guesses, board, dict);
    boards.push({ boardIndex: i, words, total: words.length });
  }

  return { boards };
}
