import { describe, expect, it } from 'vitest';
import {
  appendOrBacktrack,
  nearestCell,
  tapExtend,
  type CellCoord,
  type CellRect,
} from './pointer-path.js';

const adj = (a: CellCoord, b: CellCoord) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

describe('pointer-path', () => {
  it('hits the full bounds of rectangular controls without changing grid snapping', () => {
    const rect = { row: 0, col: 0, x: 10, y: 20, size: 44, width: 240, height: 44 };
    expect(nearestCell(249, 21, [rect], 0)).toEqual({ row: 0, col: 0 });
    expect(nearestCell(9, 30, [rect], 0)).toBeNull();
    expect(nearestCell(9, 30, [rect], 2)).toEqual({ row: 0, col: 0 });
    expect(nearestCell(10, 20, [{ row: 1, col: 0, x: 10, y: 20, size: 44 }], 0)).toBeNull();
  });
  it('backtracks when re-entering previous cell', () => {
    const path = [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
    ];
    expect(appendOrBacktrack(path, { row: 0, col: 1 }, adj)).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
  });

  it('extends path on adjacent new cell', () => {
    const path = [{ row: 0, col: 0 }];
    expect(appendOrBacktrack(path, { row: 0, col: 1 }, adj)).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
  });

  it('ignores diagonal cells while dragging', () => {
    const path = [{ row: 0, col: 0 }];
    expect(appendOrBacktrack(path, { row: 1, col: 1 }, adj)).toEqual([{ row: 0, col: 0 }]);
  });

  it('ignores cells two steps away while dragging', () => {
    const path = [{ row: 0, col: 0 }];
    expect(appendOrBacktrack(path, { row: 0, col: 2 }, adj)).toEqual([{ row: 0, col: 0 }]);
  });

  it('tap-extends adjacent cells', () => {
    expect(tapExtend([], { row: 1, col: 1 }, adj)).toEqual([{ row: 1, col: 1 }]);
    const path = [{ row: 0, col: 0 }];
    expect(tapExtend(path, { row: 0, col: 1 }, adj)).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
    expect(tapExtend(path, { row: 2, col: 2 }, adj)).toEqual([{ row: 2, col: 2 }]);
  });

  it('snaps to nearest cell within tolerance', () => {
    const rects: CellRect[] = [
      { row: 0, col: 0, x: 0, y: 0, size: 44 },
      { row: 0, col: 1, x: 44, y: 0, size: 44 },
    ];
    expect(nearestCell(22, 22, rects, 8)).toEqual({ row: 0, col: 0 });
    expect(nearestCell(60, 22, rects, 8)).toEqual({ row: 0, col: 1 });
    expect(nearestCell(200, 200, rects, 4)).toBeNull();
  });
});
