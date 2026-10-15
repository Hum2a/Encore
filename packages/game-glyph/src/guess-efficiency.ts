/**
 * Guess-efficiency helpers for Glyph result sheets (QoL M02).
 *
 * Par is a soft target below `maxGuesses` (which is `5 + boardCount`):
 * `boardCount + 3` → classic 4, Duo 5, Octo 11. Wins under that are "Under par".
 */

export type GuessEfficiencyLabel = 'Under par' | 'At par' | 'Over par';

export interface GuessEfficiency {
  readonly guessesUsed: number;
  readonly par: number;
  readonly maxGuesses: number;
  readonly boardCount: number;
  /** `guessesUsed - par` (negative is better). */
  readonly delta: number;
  readonly label: GuessEfficiencyLabel;
  /** Compact result-sheet line, e.g. `4 vs par 5 · Under par`. */
  readonly caption: string;
}

/** Soft solve target: one spare guess per board beyond a classic-style baseline. */
export function parGuesses(boardCount: number): number {
  const boards = Math.max(1, Math.floor(boardCount));
  return boards + 3;
}

/**
 * Guesses vs par for a finished win. `undefined` while playing or on a loss
 * (no efficiency score when the puzzle was not solved).
 */
export function guessEfficiency(input: {
  readonly guessesUsed: number;
  readonly boardCount: number;
  readonly maxGuesses: number;
  readonly won: boolean;
}): GuessEfficiency | undefined {
  if (!input.won) return undefined;
  const guessesUsed = Math.max(0, Math.floor(input.guessesUsed));
  const boardCount = Math.max(1, Math.floor(input.boardCount));
  const maxGuesses = Math.max(guessesUsed, Math.floor(input.maxGuesses));
  const par = parGuesses(boardCount);
  const delta = guessesUsed - par;
  const label: GuessEfficiencyLabel =
    delta < 0 ? 'Under par' : delta === 0 ? 'At par' : 'Over par';
  return {
    guessesUsed,
    par,
    maxGuesses,
    boardCount,
    delta,
    label,
    caption: `${guessesUsed} vs par ${par} · ${label}`,
  };
}
