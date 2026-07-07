import { describe, expect, it } from 'vitest';
import {
  createGrid,
  deserializeGrid,
  getCell,
  neighbors4,
  serializeGrid,
  setCell,
} from './grid.js';

describe('Grid', () => {
  it('creates and updates cells immutably', () => {
    const g0 = createGrid(2, 2);
    const g1 = setCell(g0, 0, 1, { kind: 'wall' });
    expect(getCell(g0, 0, 1).kind).toBe('open');
    expect(getCell(g1, 0, 1).kind).toBe('wall');
  });

  it('lists orthogonal neighbours', () => {
    const grid = createGrid(3, 3);
    expect(neighbors4(grid, 1, 1)).toHaveLength(4);
    expect(neighbors4(grid, 0, 0)).toEqual([
      { row: 1, col: 0 },
      { row: 0, col: 1 },
    ]);
  });

  it('round-trips through serialize/deserialize', () => {
    const grid = setCell(setCell(createGrid(3, 3), 1, 1, { kind: 'wall' }), 2, 0, {
      kind: 'wall',
    });
    const restored = deserializeGrid(serializeGrid(grid));
    expect(serializeGrid(restored)).toBe(serializeGrid(grid));
  });
});
