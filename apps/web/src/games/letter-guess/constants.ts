/** Shared letter-guess chrome timings and keyboard layout (ADR 0020). */

export const LETTER_GUESS_KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

export const LETTER_GUESS_SHAKE_MS = 400;
export const LETTER_GUESS_FLIP_MS = 450;
export const LETTER_GUESS_FLIP_STAGGER_MS = 80;

/** Hex+ pin focus pref (shared by Glyph family boards). */
export const LETTER_GUESS_PIN_STORAGE_KEY = 'encore:glyph-pin-board';

/** Board counts that unlock pin-focus chrome. */
export const LETTER_GUESS_PIN_MIN_BOARDS = 6;
