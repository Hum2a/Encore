export type CellKind = 'open' | 'wall';

export interface GridCell {
  readonly kind: CellKind;
  readonly label?: string;
}

export interface CellCoord {
  readonly row: number;
  readonly col: number;
}

export interface Grid {
  readonly rows: number;
  readonly cols: number;
  readonly cells: readonly (readonly GridCell[])[];
}

export interface SerializedGrid {
  readonly v: 1;
  readonly rows: number;
  readonly cols: number;
  /** Row-major cell kinds: `.` = open, `#` = wall */
  readonly layout: string;
}

function assertInBounds(grid: Grid, row: number, col: number): void {
  if (row < 0 || col < 0 || row >= grid.rows || col >= grid.cols) {
    throw new RangeError(`Cell (${row}, ${col}) out of bounds`);
  }
}

/**
 * Create a grid filled with open cells.
 */
export function createGrid(rows: number, cols: number, fill: CellKind = 'open'): Grid {
  if (rows < 1 || cols < 1) throw new RangeError('Grid dimensions must be positive');
  const cell: GridCell = { kind: fill };
  return {
    rows,
    cols,
    cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ...cell }))),
  };
}

/** Immutable cell update — returns a new grid. */
export function setCell(grid: Grid, row: number, col: number, cell: GridCell): Grid {
  assertInBounds(grid, row, col);
  const cells = grid.cells.map((r, ri) =>
    ri === row ? r.map((c, ci) => (ci === col ? { ...cell } : c)) : r,
  );
  return { rows: grid.rows, cols: grid.cols, cells };
}

export function getCell(grid: Grid, row: number, col: number): GridCell {
  assertInBounds(grid, row, col);
  return grid.cells[row]![col]!;
}

/** Orthogonal neighbours inside the grid. */
export function neighbors4(grid: Grid, row: number, col: number): CellCoord[] {
  const deltas = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  const out: CellCoord[] = [];
  for (const [dr, dc] of deltas) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && c >= 0 && r < grid.rows && c < grid.cols) out.push({ row: r, col: c });
  }
  return out;
}

export function serializeGrid(grid: Grid): string {
  const payload: SerializedGrid = {
    v: 1,
    rows: grid.rows,
    cols: grid.cols,
    layout: grid.cells
      .map((row) => row.map((cell) => (cell.kind === 'wall' ? '#' : '.')).join(''))
      .join('|'),
  };
  return JSON.stringify(payload);
}

export function deserializeGrid(encoded: string): Grid {
  const payload = JSON.parse(encoded) as SerializedGrid;
  if (payload.v !== 1) throw new Error(`Unsupported grid version: ${String(payload.v)}`);

  const grid = createGrid(payload.rows, payload.cols, 'open');
  const rows = payload.layout.split('|');
  if (rows.length !== payload.rows) throw new Error('Grid row count mismatch');

  return rows.reduce((g, rowStr, row) => {
    if (rowStr.length !== payload.cols) throw new Error('Grid column count mismatch');
    return rowStr.split('').reduce((inner, ch, col) => {
      if (ch === '#') return setCell(inner, row, col, { kind: 'wall' });
      if (ch !== '.') throw new Error(`Invalid cell char: ${ch}`);
      return inner;
    }, g);
  }, grid);
}
