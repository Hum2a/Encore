/** Flattened cell index: row * cols + col */
export type Cell = number;

export type ShapeClass = 'square' | 'wide' | 'tall' | 'any';

export interface PatchesClue {
  readonly cell: Cell;
  /** Area constraint; null = unconstrained. */
  readonly size: number | null;
  readonly shape: ShapeClass;
}

/** Inclusive axis-aligned rectangle. */
export interface Rect {
  readonly r0: number;
  readonly c0: number;
  readonly r1: number;
  readonly c1: number;
}

export interface PatchesPuzzle {
  readonly rows: number;
  readonly cols: number;
  readonly clues: readonly PatchesClue[];
  readonly version: number;
}

export interface PatchesSolution {
  /** One rect per clue, same order as puzzle.clues. */
  readonly regions: readonly Rect[];
}

export type PatchesMove =
  | { readonly type: 'select'; readonly clueIndex: number }
  | { readonly type: 'setRect'; readonly clueIndex: number; readonly rect: Rect }
  | { readonly type: 'clear'; readonly clueIndex: number }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export interface PatchesPlayState {
  readonly puzzle: PatchesPuzzle;
  readonly regions: readonly (Rect | null)[];
  readonly selected: number | null;
  readonly history: readonly (readonly (Rect | null)[])[];
}

export type InvalidReason =
  'off-grid' | 'bad-seed' | 'bad-size' | 'bad-shape' | 'overlap' | 'no-selection' | 'empty-history';

/** Current generator. */
export const GENERATOR_VERSION = 1;
/** Oldest decodable encoding version. */
export const MIN_DECODE_VERSION = 1;
