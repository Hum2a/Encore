import type { Cell } from './types.js';

export function toCell(row: number, col: number, cols: number): Cell {
  return row * cols + col;
}

export function fromCell(cell: Cell, cols: number): { row: number; col: number } {
  return { row: Math.floor(cell / cols), col: cell % cols };
}

export function inBounds(row: number, col: number, rows: number, cols: number): boolean {
  return row >= 0 && col >= 0 && row < rows && col < cols;
}
