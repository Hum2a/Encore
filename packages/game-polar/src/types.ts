/** Polar - balanced two-value grid. Own IP. */

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;

/** 0 empty, 1 ink, 2 open. */
export type PolarTile = 0 | 1 | 2;

export type PolarSize = 6 | 8;

export type PolarPuzzle = {
  readonly version: number;
  readonly size: PolarSize;
  readonly givens: readonly number[];
};

export type PolarSolution = {
  readonly grid: readonly number[];
};

export type PolarMove =
  | { readonly type: 'select'; readonly cell: number | null }
  | { readonly type: 'paint'; readonly value: 1 | 2 }
  | { readonly type: 'erase' }
  | { readonly type: 'place'; readonly cell: number; readonly value: PolarTile }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type PolarSnapshot = {
  readonly board: readonly number[];
  readonly selected: number | null;
};

export type PolarPlayState = {
  readonly puzzle: PolarPuzzle;
  readonly solution: readonly number[];
  readonly board: readonly number[];
  readonly selected: number | null;
  readonly history: readonly PolarSnapshot[];
};

export function sizeForDifficulty(difficulty: string): PolarSize {
  return difficulty === 'easy' ? 6 : 8;
}

export function cellCount(size: number): number {
  return size * size;
}
