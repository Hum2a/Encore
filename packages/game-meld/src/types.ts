/**
 * Meld - merge equal neighbouring numbers until one tile remains. Own IP.
 *
 * A tile is either a number or a wildcard. A wildcard only merges with a number:
 * `+k` adds k, `x2` doubles. Two wildcards never merge.
 */

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;

export type MeldTileKind = 'number' | 'add' | 'multiply';

export type MeldTile = {
  readonly kind: MeldTileKind;
  /** Number value, add amount, or multiply factor. */
  readonly value: number;
};

export type MeldCell = MeldTile | null;

export type MeldPuzzle = {
  readonly version: number;
  readonly size: number;
  /** Row-major cells. `null` is an empty square. */
  readonly cells: readonly MeldCell[];
};

/** One merge: the tile at `from` moves onto `to`, which keeps the combined value. */
export type MeldMerge = {
  readonly from: number;
  readonly to: number;
};

export type MeldSolution = {
  readonly moves: readonly MeldMerge[];
};

export type MeldMove =
  | { readonly type: 'select'; readonly cell: number }
  | { readonly type: 'clearSelection' }
  | { readonly type: 'merge'; readonly from: number; readonly to: number }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type MeldSnapshot = {
  readonly cells: readonly MeldCell[];
  readonly selected: number | null;
};

export type MeldPlayState = {
  readonly puzzle: MeldPuzzle;
  readonly cells: readonly MeldCell[];
  readonly selected: number | null;
  readonly history: readonly MeldSnapshot[];
  /** Completed merges this attempt. */
  readonly merges: number;
};

/** Board shape and build budget for a difficulty band. */
export type MeldShape = {
  readonly size: number;
  readonly tiles: number;
  readonly wildcards: number;
  /** Value of the single tile the board collapses into. */
  readonly root: number;
};

export const MELD_SHAPES: Readonly<Record<'easy' | 'medium' | 'hard', MeldShape>> = {
  easy: { size: 3, tiles: 8, wildcards: 0, root: 16 },
  medium: { size: 4, tiles: 12, wildcards: 1, root: 32 },
  hard: { size: 5, tiles: 14, wildcards: 2, root: 64 },
};

export function shapeForDifficulty(difficulty: string): MeldShape {
  if (difficulty === 'easy') return MELD_SHAPES.easy;
  if (difficulty === 'hard') return MELD_SHAPES.hard;
  return MELD_SHAPES.medium;
}
