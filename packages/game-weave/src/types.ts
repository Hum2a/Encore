/** Flattened cell index: row * cols + col */
export type Cell = number;

export interface WallEdge {
  readonly a: Cell;
  readonly b: Cell;
}

export interface WeavePuzzle {
  readonly rows: number;
  readonly cols: number;
  /** Uppercase A–Z, length rows*cols. */
  readonly letters: string;
  /** Answer bank (uppercase). */
  readonly words: readonly string[];
  readonly walls: readonly WallEdge[];
  readonly version: number;
}

export interface WeaveWordPath {
  readonly word: string;
  readonly path: readonly Cell[];
}

export interface WeaveSolution {
  readonly paths: readonly WeaveWordPath[];
}

export type WeaveMove =
  | { readonly type: 'extend'; readonly to: Cell }
  | { readonly type: 'backtrack' }
  | { readonly type: 'reset' };

export interface WeavePlayState {
  readonly puzzle: WeavePuzzle;
  readonly activePath: readonly Cell[];
  readonly completed: readonly WeaveWordPath[];
}

export type InvalidReason =
  'diagonal' | 'walled' | 'revisit' | 'off-grid' | 'used' | 'bad-prefix' | 'at-start';

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;
