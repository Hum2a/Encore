import { describe, expect, it } from 'vitest';
import { appendOrBacktrack } from './input/pointer-path.js';

describe('@encore/ui-kit', () => {
  it('exports pointer path utilities', () => {
    expect(appendOrBacktrack([], { row: 0, col: 0 })).toEqual([{ row: 0, col: 0 }]);
  });
});
