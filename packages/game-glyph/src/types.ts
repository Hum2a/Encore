/** Glyph - letter-mark daily. Own IP; not third-party branded. */

/** v5: easy multi-board answers ordered by band frequency (D04); v4 chemistry retained. */
export const GENERATOR_VERSION = 5;
export const MIN_DECODE_VERSION = 1;
export const GUESS_LIST_VERSION = 2;
export const WORD_LENGTH = 5;

export type GlyphMark = 'correct' | 'present' | 'absent';

export type GlyphStatus = 'playing' | 'won' | 'lost';

export type InvalidReason = 'short' | 'unknown' | 'hard' | 'locked' | 'bad-letter' | 'full';

/** Practice-only drills (P02). Not a competitive gameId; no streaks. */
export type GlyphDrillId = 'greens-in-3' | 'hard-only' | 'keyboard-only';

export interface GlyphPuzzle {
  readonly version: number;
  readonly wordLength: number;
  readonly boardCount: number;
  readonly maxGuesses: number;
  /** Uppercase secrets; length === boardCount. */
  readonly answers: readonly string[];
  readonly guessListVersion: number;
  /**
   * Scaffold sibling: correct letters known before play.
   * Length === wordLength when present; `''` = unknown slot, `A`-`Z` = locked correct.
   */
  readonly revealed?: readonly string[];
  /**
   * Constraint sibling: seeded ordered list of true facts about the answer.
   * Revealed one-at-a-time on each unsuccessful submit (see play state count).
   */
  readonly constraints?: readonly GlyphConstraint[];
}

/** One true fact about a Constraint answer (player label is share-safe only once revealed). */
export type GlyphConstraintKind =
  | 'starts-vowel'
  | 'starts-consonant'
  | 'ends-vowel'
  | 'ends-consonant'
  | 'no-repeats'
  | 'has-repeats'
  | 'contains-vowel'
  | 'letter-present';

export interface GlyphConstraint {
  readonly id: string;
  readonly kind: GlyphConstraintKind;
  readonly label: string;
  /** Letter payload for vowel / present kinds. */
  readonly letter?: string;
}

export interface GlyphSolution {
  readonly words: readonly string[];
}

export type GlyphMove =
  | {
      readonly type: 'configure';
      readonly hardMode: boolean;
      /** Practice drill; omit or null clears. Locked after the first guess. */
      readonly drill?: GlyphDrillId | null;
    }
  | { readonly type: 'type'; readonly letter: string }
  | { readonly type: 'backspace' }
  | { readonly type: 'submit' }
  | { readonly type: 'reset' };

export interface GlyphBoardState {
  readonly marks: readonly (readonly GlyphMark[])[];
  readonly solved: boolean;
}

export interface GlyphPlayState {
  readonly puzzle: GlyphPuzzle;
  readonly hardMode: boolean;
  /** Active practice drill, or null for normal play. */
  readonly drill: GlyphDrillId | null;
  readonly draft: string;
  readonly guesses: readonly string[];
  readonly boards: readonly GlyphBoardState[];
  readonly status: GlyphStatus;
  /**
   * Constraint sibling: how many of `puzzle.constraints` are unlocked.
   * 0 when the puzzle has no constraint queue.
   */
  readonly revealedConstraintCount: number;
}
