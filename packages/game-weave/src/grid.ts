import type { Cell, WallEdge, WeavePuzzle } from './types.js';

export function totalCells(puzzle: Pick<WeavePuzzle, 'rows' | 'cols'>): number {
  return puzzle.rows * puzzle.cols;
}

export function fromCell(cell: Cell, cols: number): { row: number; col: number } {
  return { row: Math.floor(cell / cols), col: cell % cols };
}

export function toCell(row: number, col: number, cols: number): Cell {
  return row * cols + col;
}

export function inBounds(cell: Cell, rows: number, cols: number): boolean {
  return cell >= 0 && cell < rows * cols;
}

export function neighbors(cell: Cell, rows: number, cols: number): Cell[] {
  const { row, col } = fromCell(cell, cols);
  const out: Cell[] = [];
  if (row > 0) out.push(toCell(row - 1, col, cols));
  if (row < rows - 1) out.push(toCell(row + 1, col, cols));
  if (col > 0) out.push(toCell(row, col - 1, cols));
  if (col < cols - 1) out.push(toCell(row, col + 1, cols));
  return out;
}

export function isOrthAdjacent(a: Cell, b: Cell, cols: number): boolean {
  const ar = Math.floor(a / cols);
  const ac = a % cols;
  const br = Math.floor(b / cols);
  const bc = b % cols;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}

export function canonicalEdge(a: Cell, b: Cell): WallEdge {
  return a < b ? { a, b } : { a: b, b: a };
}

export function wallKey(a: Cell, b: Cell): string {
  const e = canonicalEdge(a, b);
  return `${e.a}:${e.b}`;
}

export function wallSet(walls: readonly WallEdge[]): Set<string> {
  const s = new Set<string>();
  for (const w of walls) s.add(wallKey(w.a, w.b));
  return s;
}

export function isWalled(walls: Set<string>, a: Cell, b: Cell): boolean {
  return walls.has(wallKey(a, b));
}

export function letterAt(puzzle: WeavePuzzle, cell: Cell): string {
  return puzzle.letters[cell] ?? '';
}
