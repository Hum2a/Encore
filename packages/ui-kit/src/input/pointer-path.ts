/** Grid cell coordinate. */
export interface CellCoord {
  readonly row: number;
  readonly col: number;
}

export function coordsEqual(a: CellCoord, b: CellCoord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function coordKey(cell: CellCoord): string {
  return `${cell.row},${cell.col}`;
}

/**
 * Drag-trace path update with back-track-to-undo.
 * Re-entering the previous cell removes the last step.
 * Appends only when `isAdjacent(head, cell)` - skips/diagonals are ignored.
 */
export function appendOrBacktrack(
  path: readonly CellCoord[],
  cell: CellCoord,
  isAdjacent: (from: CellCoord, to: CellCoord) => boolean,
): CellCoord[] {
  if (path.length === 0) return [cell];

  const last = path[path.length - 1]!;
  if (coordsEqual(last, cell)) return [...path];

  if (path.length >= 2) {
    const prev = path[path.length - 2]!;
    if (coordsEqual(prev, cell)) return path.slice(0, -1);
  }

  if (path.some((c) => coordsEqual(c, cell))) return [...path];
  if (!isAdjacent(last, cell)) return [...path];
  return [...path, cell];
}

/** Tap-to-extend: append adjacent cell or start path. */
export function tapExtend(
  path: readonly CellCoord[],
  cell: CellCoord,
  isAdjacent: (from: CellCoord, to: CellCoord) => boolean,
): CellCoord[] {
  if (path.length === 0) return [cell];
  const last = path[path.length - 1]!;
  if (coordsEqual(last, cell)) return [...path];
  if (path.some((c) => coordsEqual(c, cell))) return [...path];
  if (isAdjacent(last, cell)) return [...path, cell];
  return [cell];
}

export interface CellRect {
  readonly row: number;
  readonly col: number;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** Optional rectangular control bounds; grids keep their existing circular snap. */
  readonly width?: number;
  readonly height?: number;
}

/**
 * Find nearest cell center within snap tolerance (px).
 */
export function nearestCell(
  x: number,
  y: number,
  rects: readonly CellRect[],
  tolerance: number,
): CellCoord | null {
  let best: { cell: CellCoord; dist: number } | null = null;

  for (const rect of rects) {
    if (rect.width !== undefined && rect.height !== undefined) {
      const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width));
      const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height));
      if (Math.hypot(dx, dy) <= tolerance) {
        const dist = Math.hypot(x - (rect.x + rect.width / 2), y - (rect.y + rect.height / 2));
        if (!best || dist < best.dist) best = { cell: { row: rect.row, col: rect.col }, dist };
      }
      continue;
    }
    const cx = rect.x + rect.size / 2;
    const cy = rect.y + rect.size / 2;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist <= rect.size / 2 + tolerance) {
      if (!best || dist < best.dist) {
        best = { cell: { row: rect.row, col: rect.col }, dist };
      }
    }
  }

  return best?.cell ?? null;
}
