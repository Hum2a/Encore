import { describe, expect, it } from 'vitest';
import { appendOrBacktrack } from './input/pointer-path.js';

describe('@encore/ui-kit', () => {
  it('exports pointer path utilities', () => {
    const adj = (a: { row: number; col: number }, b: { row: number; col: number }) =>
      Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
    expect(appendOrBacktrack([], { row: 0, col: 0 }, adj)).toEqual([{ row: 0, col: 0 }]);
  });
});
