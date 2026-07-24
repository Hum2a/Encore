import { BOX_H, BOX_W, CELL_COUNT, SIZE } from './types.js';

export function toCell(row: number, col: number): number {
  return row * SIZE + col;
}

export function fromCell(cell: number): { row: number; col: number } {
  return { row: Math.floor(cell / SIZE), col: cell % SIZE };
}

/** Six 2×3 boxes: bands of 2 rows × 2 boxes of 3 cols. */
export function boxIndex(row: number, col: number): number {
  return Math.floor(row / BOX_H) * (SIZE / BOX_W) + Math.floor(col / BOX_W);
}

export function boxIndexCell(cell: number): number {
  const { row, col } = fromCell(cell);
  return boxIndex(row, col);
}

export function emptyGrid(): number[] {
  return Array.from({ length: CELL_COUNT }, () => 0);
}

export function cloneGrid(g: readonly number[]): number[] {
  return [...g];
}

/** True if digit can be placed at cell given current grid (0s ignored). */
export function canPlace(grid: readonly number[], cell: number, digit: number): boolean {
  if (digit < 1 || digit > SIZE) return false;
  const { row, col } = fromCell(cell);
  for (let c = 0; c < SIZE; c++) {
    if (c !== col && grid[toCell(row, c)] === digit) return false;
  }
  for (let r = 0; r < SIZE; r++) {
    if (r !== row && grid[toCell(r, col)] === digit) return false;
  }
  const br = Math.floor(row / BOX_H) * BOX_H;
  const bc = Math.floor(col / BOX_W) * BOX_W;
  for (let r = br; r < br + BOX_H; r++) {
    for (let c = bc; c < bc + BOX_W; c++) {
      const i = toCell(r, c);
      if (i !== cell && grid[i] === digit) return false;
    }
  }
  return true;
}

/** Cells that conflict with cell's digit (same row/col/box duplicates). */
export function conflictCells(grid: readonly number[], cell: number): number[] {
  const digit = grid[cell] ?? 0;
  if (digit <= 0) return [];
  const out: number[] = [];
  const { row, col } = fromCell(cell);
  for (let i = 0; i < CELL_COUNT; i++) {
    if (i === cell || grid[i] !== digit) continue;
    const p = fromCell(i);
    if (
      p.row === row ||
      p.col === col ||
      boxIndex(p.row, p.col) === boxIndex(row, col)
    ) {
      out.push(i);
    }
  }
  return out;
}

export function allConflicts(grid: readonly number[]): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < CELL_COUNT; i++) {
    if ((grid[i] ?? 0) <= 0) continue;
    for (const c of conflictCells(grid, i)) {
      bad.add(i);
      bad.add(c);
    }
  }
  return bad;
}

export function noteBit(digit: number): number {
  return 1 << (digit - 1);
}

export function hasNote(mask: number, digit: number): boolean {
  return (mask & noteBit(digit)) !== 0;
}

export function toggleNoteBit(mask: number, digit: number): number {
  return mask ^ noteBit(digit);
}

export function clearNoteDigit(notes: readonly number[], digit: number, peers: readonly number[]): number[] {
  const bit = noteBit(digit);
  const next = [...notes];
  for (const i of peers) {
    next[i] = (next[i] ?? 0) & ~bit;
  }
  return next;
}

export function peerCells(cell: number): number[] {
  const { row, col } = fromCell(cell);
  const peers = new Set<number>();
  for (let c = 0; c < SIZE; c++) peers.add(toCell(row, c));
  for (let r = 0; r < SIZE; r++) peers.add(toCell(r, col));
  const br = Math.floor(row / BOX_H) * BOX_H;
  const bc = Math.floor(col / BOX_W) * BOX_W;
  for (let r = br; r < br + BOX_H; r++) {
    for (let c = bc; c < bc + BOX_W; c++) peers.add(toCell(r, c));
  }
  peers.delete(cell);
  return [...peers];
}
