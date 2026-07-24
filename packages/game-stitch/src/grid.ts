import type { Cell, WallEdge, Waypoint, StitchPuzzle } from './types.js';

export function toCell(row: number, col: number, cols: number): Cell {
  return row * cols + col;
}

export function fromCell(cell: Cell, cols: number): { row: number; col: number } {
  return { row: Math.floor(cell / cols), col: cell % cols };
}

export function inBounds(cell: Cell, rows: number, cols: number): boolean {
  const { row, col } = fromCell(cell, cols);
  return row >= 0 && col >= 0 && row < rows && col < cols;
}

export function canonicalEdge(a: Cell, b: Cell): WallEdge {
  return a < b ? { a, b } : { a: b, b: a };
}

export function edgeKey(a: Cell, b: Cell): string {
  const e = canonicalEdge(a, b);
  return `${e.a}:${e.b}`;
}

export function wallSet(walls: readonly WallEdge[]): Set<string> {
  return new Set(walls.map((w) => edgeKey(w.a, w.b)));
}

export function isWalled(walls: Set<string>, a: Cell, b: Cell): boolean {
  return walls.has(edgeKey(a, b));
}

/** Orthogonal neighbours inside the grid. */
export function neighbors(cell: Cell, rows: number, cols: number): Cell[] {
  const { row, col } = fromCell(cell, cols);
  const out: Cell[] = [];
  if (row > 0) out.push(toCell(row - 1, col, cols));
  if (row + 1 < rows) out.push(toCell(row + 1, col, cols));
  if (col > 0) out.push(toCell(row, col - 1, cols));
  if (col + 1 < cols) out.push(toCell(row, col + 1, cols));
  return out;
}

export function isOrthAdjacent(a: Cell, b: Cell, cols: number): boolean {
  const pa = fromCell(a, cols);
  const pb = fromCell(b, cols);
  return Math.abs(pa.row - pb.row) + Math.abs(pa.col - pb.col) === 1;
}

export function waypointAt(puzzle: StitchPuzzle, cell: Cell): number | undefined {
  return puzzle.waypoints.find((w) => w.cell === cell)?.label;
}

export function startCell(puzzle: StitchPuzzle): Cell {
  const wp = puzzle.waypoints.find((w) => w.label === 1);
  if (!wp) throw new Error('Stitch puzzle missing waypoint 1');
  return wp.cell;
}

export function totalCells(puzzle: StitchPuzzle): number {
  return puzzle.rows * puzzle.cols;
}

export function pathEdges(order: readonly Cell[]): Set<string> {
  const edges = new Set<string>();
  for (let i = 1; i < order.length; i++) {
    edges.add(edgeKey(order[i - 1]!, order[i]!));
  }
  return edges;
}

export function sortWaypoints(waypoints: readonly { cell: Cell; label: number }[]): Waypoint[] {
  return [...waypoints].sort((a, b) => a.label - b.label);
}

export function relabelByPathOrder(
  order: readonly Cell[],
  waypoints: readonly Waypoint[],
): Waypoint[] {
  const cells = new Set(waypoints.map((w) => w.cell));
  const onPath = order.filter((c) => cells.has(c));
  return onPath.map((cell, i) => ({ cell, label: i + 1 }));
}
