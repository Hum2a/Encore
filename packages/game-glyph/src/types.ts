/** Glyph - letter-mark daily. Own IP; not third-party branded. */

/** v4: multi-board complementary letter chemistry in `pickAnswers`. */
export const GENERATOR_VERSION = 4;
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
}
