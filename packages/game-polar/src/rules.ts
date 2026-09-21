export function cloneGrid(grid: readonly number[]): number[] {
  return [...grid];
}

function rowCol(cell: number, size: number): { row: number; col: number } {
  return { row: Math.floor(cell / size), col: cell % size };
}

function runLength(
  grid: readonly number[],
  size: number,
  row: number,
  col: number,
  value: number,
): number {
  let n = 1;
  const dirs = [
    [0, 1],
    [1, 0],
  ] as const;
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const sign of [-1, 1]) {
      let r = row + sign * dr;
      let c = col + sign * dc;
      while (r >= 0 && c >= 0 && r < size && c < size && grid[r * size + c] === value) {
        count += 1;
        r += sign * dr;
        c += sign * dc;
      }
    }
    if (count > n) n = count;
  }
  return n;
}

function lineOk(
  grid: readonly number[],
  size: number,
  index: number,
  axis: 'row' | 'col',
  value: number,
): boolean {
  const half = size / 2;
  let same = 0;
  let other = 0;
  let empty = 0;
  for (let i = 0; i < size; i++) {
    const cell = axis === 'row' ? index * size + i : i * size + index;
    const v = grid[cell] ?? 0;
    if (v === 0) empty += 1;
    else if (v === value) same += 1;
    else other += 1;
  }
  if (same > half || other > half) return false;
  if (same + empty < half) return false;
  if (other + empty < half) return false;
  return true;
}

/** True when `value` may be written into an empty cell without breaking Polar rules. */
export function canPlace(
  grid: readonly number[],
  cell: number,
  value: 1 | 2,
  size: number,
): boolean {
  if ((grid[cell] ?? 0) !== 0) return false;
  if (value !== 1 && value !== 2) return false;
  const { row, col } = rowCol(cell, size);
  const next = cloneGrid(grid);
  next[cell] = value;
  if (runLength(next, size, row, col, value) >= 3) return false;
  if (!lineOk(next, size, row, 'row', value)) return false;
  if (!lineOk(next, size, col, 'col', value)) return false;
  return true;
}

export function conflictCells(grid: readonly number[], size: number): Set<number> {
  const bad = new Set<number>();
  const markRun = (cells: number[]) => {
    let runVal = 0;
    let runStart = 0;
    for (let i = 0; i <= cells.length; i++) {
      const v = i < cells.length ? (grid[cells[i]!] ?? 0) : 0;
      if (i === 0) {
        runVal = v;
        runStart = 0;
        continue;
      }
      if (v !== runVal) {
        if (runVal === 1 || runVal === 2) {
          const len = i - runStart;
          if (len >= 3) {
            for (let k = runStart; k < i; k++) bad.add(cells[k]!);
          }
        }
        runVal = v;
        runStart = i;
      }
    }
  };

  for (let r = 0; r < size; r++) {
    const cells: number[] = [];
    for (let c = 0; c < size; c++) cells.push(r * size + c);
    markRun(cells);
  }
  for (let c = 0; c < size; c++) {
    const cells: number[] = [];
    for (let r = 0; r < size; r++) cells.push(r * size + c);
    markRun(cells);
  }

  const half = size / 2;
  const markLine = (cells: number[]) => {
    let a = 0;
    let b = 0;
    let empty = 0;
    for (const cell of cells) {
      const v = grid[cell] ?? 0;
      if (v === 0) empty += 1;
      else if (v === 1) a += 1;
      else if (v === 2) b += 1;
    }
    if (empty === 0 && (a !== half || b !== half)) {
      for (const cell of cells) bad.add(cell);
    }
    if (a > half || b > half) {
      for (const cell of cells) {
        if ((grid[cell] ?? 0) !== 0) bad.add(cell);
      }
    }
  };

  for (let r = 0; r < size; r++) {
    const cells: number[] = [];
    for (let c = 0; c < size; c++) cells.push(r * size + c);
    markLine(cells);
  }
  for (let c = 0; c < size; c++) {
    const cells: number[] = [];
    for (let r = 0; r < size; r++) cells.push(r * size + c);
    markLine(cells);
  }

  return bad;
}

export function isLegalComplete(grid: readonly number[], size: number): boolean {
  if (grid.length !== size * size) return false;
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (v !== 1 && v !== 2) return false;
  }
  return conflictCells(grid, size).size === 0;
}
