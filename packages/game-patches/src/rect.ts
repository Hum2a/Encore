import { fromCell, inBounds, toCell } from './grid.js';
import type { Cell, PatchesClue, Rect, ShapeClass } from './types.js';

export function rectArea(rect: Rect): number {
  return (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
}

export function rectHeight(rect: Rect): number {
  return rect.r1 - rect.r0 + 1;
}

export function rectWidth(rect: Rect): number {
  return rect.c1 - rect.c0 + 1;
}

export function normalizeRect(a: Rect): Rect {
  return {
    r0: Math.min(a.r0, a.r1),
    c0: Math.min(a.c0, a.c1),
    r1: Math.max(a.r0, a.r1),
    c1: Math.max(a.c0, a.c1),
  };
}

export function rectsEqual(a: Rect, b: Rect): boolean {
  return a.r0 === b.r0 && a.c0 === b.c0 && a.r1 === b.r1 && a.c1 === b.c1;
}

export function cellInRect(cell: Cell, rect: Rect, cols: number): boolean {
  const { row, col } = fromCell(cell, cols);
  return row >= rect.r0 && row <= rect.r1 && col >= rect.c0 && col <= rect.c1;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return !(a.r1 < b.r0 || b.r1 < a.r0 || a.c1 < b.c0 || b.c1 < a.c0);
}

export function shapeOf(rect: Rect): ShapeClass {
  const h = rectHeight(rect);
  const w = rectWidth(rect);
  if (h === w) return 'square';
  if (w > h) return 'wide';
  return 'tall';
}

export function matchesShape(rect: Rect, shape: ShapeClass): boolean {
  if (shape === 'any') return true;
  return shapeOf(rect) === shape;
}

export function matchesClue(rect: Rect, clue: PatchesClue, cols: number): boolean {
  if (!cellInRect(clue.cell, rect, cols)) return false;
  if (clue.size != null && rectArea(rect) !== clue.size) return false;
  return matchesShape(rect, clue.shape);
}

export function rectInGrid(rect: Rect, rows: number, cols: number): boolean {
  return (
    inBounds(rect.r0, rect.c0, rows, cols) &&
    inBounds(rect.r1, rect.c1, rows, cols) &&
    rect.r0 <= rect.r1 &&
    rect.c0 <= rect.c1
  );
}

/** Paint region ids (clue index) into a flat grid; -1 = empty. Throws on overlap. */
export function paintRegions(
  regions: readonly (Rect | null)[],
  rows: number,
  cols: number,
): Int16Array {
  const grid = new Int16Array(rows * cols).fill(-1);
  for (let i = 0; i < regions.length; i++) {
    const rect = regions[i];
    if (!rect) continue;
    for (let r = rect.r0; r <= rect.r1; r++) {
      for (let c = rect.c0; c <= rect.c1; c++) {
        const idx = toCell(r, c, cols);
        if (grid[idx]! !== -1) throw new Error('overlap');
        grid[idx] = i;
      }
    }
  }
  return grid;
}

export function coversAll(regions: readonly (Rect | null)[], rows: number, cols: number): boolean {
  try {
    const grid = paintRegions(regions, rows, cols);
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]! < 0) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Build a rect from seed cell and opposite corner cell. */
export function rectFromCorners(seed: Cell, opposite: Cell, cols: number): Rect {
  const a = fromCell(seed, cols);
  const b = fromCell(opposite, cols);
  return normalizeRect({ r0: a.row, c0: a.col, r1: b.row, c1: b.col });
}

/**
 * Resize `existing` by moving the corner nearest to `at`.
 * The opposite corner stays fixed; the rect is expanded so `seed` remains inside.
 */
export function resizeRectToward(
  existing: Rect,
  seed: Cell,
  at: { readonly row: number; readonly col: number },
  cols: number,
): Rect {
  const s = fromCell(seed, cols);
  const corners = [
    { r: existing.r0, c: existing.c0 },
    { r: existing.r0, c: existing.c1 },
    { r: existing.r1, c: existing.c0 },
    { r: existing.r1, c: existing.c1 },
  ] as const;
  let free = corners[0]!;
  let best = Infinity;
  for (const corner of corners) {
    const d = Math.abs(corner.r - at.row) + Math.abs(corner.c - at.col);
    if (d < best) {
      best = d;
      free = corner;
    }
  }
  const fixed = {
    r: free.r === existing.r0 ? existing.r1 : existing.r0,
    c: free.c === existing.c0 ? existing.c1 : existing.c0,
  };
  const next = normalizeRect({
    r0: fixed.r,
    c0: fixed.c,
    r1: at.row,
    c1: at.col,
  });
  return {
    r0: Math.min(next.r0, s.row),
    c0: Math.min(next.c0, s.col),
    r1: Math.max(next.r1, s.row),
    c1: Math.max(next.c1, s.col),
  };
}
