/** Flattened cell index: row * cols + col */
export type Cell = number;

export interface Waypoint {
  readonly cell: Cell;
  readonly label: number;
}

export interface WallEdge {
  readonly a: Cell;
  readonly b: Cell;
}

export interface ZipPuzzle {
  readonly rows: number;
  readonly cols: number;
  readonly waypoints: readonly Waypoint[];
  readonly walls: readonly WallEdge[];
  readonly version: number;
}

export interface ZipSolution {
  readonly order: readonly Cell[];
}

export type ZipMove =
  | { readonly type: 'extend'; readonly to: Cell }
  | { readonly type: 'backtrack' }
  | { readonly type: 'reset' };

export interface ZipPlayState {
  readonly puzzle: ZipPuzzle;
  readonly path: readonly Cell[];
}

export type InvalidReason = 'diagonal' | 'walled' | 'revisit' | 'out-of-order' | 'off-grid';

export const GENERATOR_VERSION = 1;
