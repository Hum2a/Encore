export function cloneGrid(grid: readonly number[]): number[] {
  return [...grid];
}

export function attacks(r1: number, c1: number, r2: number, c2: number): boolean {
  return r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2);
}

export function queenCells(grid: readonly number[], size: number): number[] {
  const out: number[] = [];
  const n = size * size;
  for (let i = 0; i < n; i++) if ((grid[i] ?? 0) === 1) out.push(i);
  return out;
}

export function conflictCells(grid: readonly number[], size: number): Set<number> {
  const queens = queenCells(grid, size);
  const bad = new Set<number>();
  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      const a = queens[i]!;
      const b = queens[j]!;
      const r1 = Math.floor(a / size);
      const c1 = a % size;
      const r2 = Math.floor(b / size);
      const c2 = b % size;
      if (attacks(r1, c1, r2, c2)) {
        bad.add(a);
        bad.add(b);
      }
    }
  }
  return bad;
}

/** Exactly one mark per row and column, and no diagonal attacks. */
export function isSafePlacement(grid: readonly number[], size: number): boolean {
  if (queenCells(grid, size).length !== size) return false;
  return conflictCells(grid, size).size === 0;
}

export function keepsGivens(grid: readonly number[], givens: readonly number[]): boolean {
  for (let i = 0; i < givens.length; i++) {
    if ((givens[i] ?? 0) === 1 && (grid[i] ?? 0) !== 1) return false;
  }
  return true;
}
