/** Lattice — 6×6 digit grid (2×3 boxes). Own IP; not third-party branded. */

export const SIZE = 6;
export const BOX_H = 2;
export const BOX_W = 3;
export const CELL_COUNT = SIZE * SIZE;
export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;

export type Digit = 1 | 2 | 3 | 4 | 5 | 6;

/** Flat length-36 grids; 0 = empty. */
export type LatticePuzzle = {
  readonly version: number;
  readonly size: typeof SIZE;
  /** Givens: 0 empty, 1–6 clue. */
  readonly givens: readonly number[];
};

export type LatticeSolution = {
  readonly grid: readonly number[];
};

export type LatticeMove =
  | { readonly type: 'select'; readonly cell: number | null }
  | { readonly type: 'setNotesMode'; readonly on: boolean }
  | { readonly type: 'setDigit'; readonly digit: Digit }
  | { readonly type: 'toggleNote'; readonly digit: Digit }
  | { readonly type: 'erase' }
  | { readonly type: 'place'; readonly cell: number; readonly digit: Digit }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type LatticeSnapshot = {
  readonly board: readonly number[];
  readonly notes: readonly number[];
  readonly selected: number | null;
  readonly notesMode: boolean;
};

export type LatticePlayState = {
  readonly puzzle: LatticePuzzle;
  readonly solution: readonly number[];
  readonly board: readonly number[];
  /** Bitmask per cell: bit (d-1) means note for digit d. */
  readonly notes: readonly number[];
  readonly selected: number | null;
  readonly notesMode: boolean;
  readonly history: readonly LatticeSnapshot[];
};

export type InvalidReason =
  | 'given'
  | 'bad-cell'
  | 'bad-digit'
  | 'no-selection'
  | 'empty-history';
