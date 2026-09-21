/** Crest - place marks so none share a row, column, or diagonal. Own IP. */

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;

export type CrestSize = 5 | 6 | 8;

/** 0 empty, 1 mark. */
export type CrestPuzzle = {
  readonly version: number;
  readonly size: CrestSize;
  readonly givens: readonly number[];
};

export type CrestSolution = {
  readonly grid: readonly number[];
};

export type CrestMove =
  | { readonly type: 'select'; readonly cell: number | null }
  | { readonly type: 'toggle' }
  | { readonly type: 'place'; readonly cell: number; readonly value: 0 | 1 }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type CrestSnapshot = {
  readonly board: readonly number[];
  readonly selected: number | null;
};

export type CrestPlayState = {
  readonly puzzle: CrestPuzzle;
  readonly solution: readonly number[];
  readonly board: readonly number[];
  readonly selected: number | null;
  readonly history: readonly CrestSnapshot[];
};

export function sizeForDifficulty(difficulty: string): CrestSize {
  if (difficulty === 'easy') return 5;
  if (difficulty === 'medium') return 6;
  return 8;
}

export function cellCount(size: number): number {
  return size * size;
}
