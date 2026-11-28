import type { MeldCell, MeldMerge, MeldTile } from './types.js';

export function numberTile(value: number): MeldTile {
  return { kind: 'number', value };
}

export function addTile(amount: number): MeldTile {
  return { kind: 'add', value: amount };
}

export function multiplyTile(factor: number): MeldTile {
  return { kind: 'multiply', value: factor };
}

export function isWildcard(tile: MeldTile | null | undefined): tile is MeldTile {
  return Boolean(tile) && tile!.kind !== 'number';
}

export function isNumberTile(tile: MeldTile | null | undefined): tile is MeldTile {
  return Boolean(tile) && tile!.kind === 'number';
}

/** Player-facing label: `8`, `+2`, or `x2`. */
export function tileLabel(tile: MeldTile): string {
  if (tile.kind === 'number') return String(tile.value);
  if (tile.kind === 'add') return `+${tile.value}`;
  return `x${tile.value}`;
}

export function tileKey(tile: MeldTile): string {
  if (tile.kind === 'number') return String(tile.value);
  return `${tile.kind === 'add' ? '+' : 'x'}${tile.value}`;
}

export function countTiles(cells: readonly MeldCell[]): number {
  let n = 0;
  for (const cell of cells) if (cell) n += 1;
  return n;
}

export function isSingleTile(cells: readonly MeldCell[]): boolean {
  return countTiles(cells) === 1;
}

/** Orthogonal neighbours of a row-major cell index. */
export function neighbors4(size: number, cell: number): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const out: number[] = [];
  if (row > 0) out.push(cell - size);
  if (row < size - 1) out.push(cell + size);
  if (col > 0) out.push(cell - 1);
  if (col < size - 1) out.push(cell + 1);
  return out;
}

export function areAdjacent(size: number, a: number, b: number): boolean {
  if (a === b) return false;
  const rowA = Math.floor(a / size);
  const colA = a % size;
  const rowB = Math.floor(b / size);
  const colB = b % size;
  return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
}

/**
 * The tile left on the destination after a merge, or null when the pair cannot
 * combine. Both tiles must be present; adjacency is checked by the caller.
 */
export function mergeValue(from: MeldCell, to: MeldCell): MeldTile | null {
  if (!from || !to) return null;
  const fromIsNumber = from.kind === 'number';
  const toIsNumber = to.kind === 'number';
  if (fromIsNumber && toIsNumber) {
    return from.value === to.value ? numberTile(from.value + to.value) : null;
  }
  if (fromIsNumber === toIsNumber) return null;

  const wildcard = fromIsNumber ? to : from;
  const number = fromIsNumber ? from : to;
  if (wildcard.kind === 'add') return numberTile(number.value + wildcard.value);
  if (wildcard.kind === 'multiply') return numberTile(number.value * wildcard.value);
  return null;
}

export function canMergeTiles(size: number, cells: readonly MeldCell[], from: number, to: number) {
  if (from === to) return false;
  if (!areAdjacent(size, from, to)) return false;
  return mergeValue(cells[from] ?? null, cells[to] ?? null) !== null;
}

/** Cells the tile at `from` may be dragged onto. */
export function legalTargets(size: number, cells: readonly MeldCell[], from: number): number[] {
  if (!cells[from]) return [];
  return neighbors4(size, from).filter((cell) => canMergeTiles(size, cells, from, cell));
}

/**
 * Every legal directed merge. Direction matters: the combined tile stays on the
 * destination, so `a -> b` and `b -> a` leave different boards.
 */
export function legalMerges(size: number, cells: readonly MeldCell[]): MeldMerge[] {
  const out: MeldMerge[] = [];
  for (let from = 0; from < cells.length; from++) {
    if (!cells[from]) continue;
    for (const to of neighbors4(size, from)) {
      if (canMergeTiles(size, cells, from, to)) out.push({ from, to });
    }
  }
  return out;
}

export function hasLegalMerge(size: number, cells: readonly MeldCell[]): boolean {
  for (let from = 0; from < cells.length; from++) {
    if (!cells[from]) continue;
    for (const to of neighbors4(size, from)) {
      if (canMergeTiles(size, cells, from, to)) return true;
    }
  }
  return false;
}

/** Immutable merge: `from` empties, `to` keeps the combined value. */
export function applyMergeCells(
  size: number,
  cells: readonly MeldCell[],
  from: number,
  to: number,
): readonly MeldCell[] {
  const merged = mergeValue(cells[from] ?? null, cells[to] ?? null);
  if (!merged) return cells;
  const next = [...cells];
  next[from] = null;
  next[to] = merged;
  return next;
}

/** Stable key for solver memoisation. */
export function cellsKey(cells: readonly MeldCell[]): string {
  return cells.map((cell) => (cell ? tileKey(cell) : '.')).join(',');
}
