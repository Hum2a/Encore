import type { Rng } from '@encore/engine-core';
import { neighbors, toCell } from './grid.js';
import type { Cell, StitchSolution } from './types.js';

/** Boustrophedon snake Hamiltonian path over rows×cols. */
export function snakePath(rows: number, cols: number): Cell[] {
  const path: Cell[] = [];
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < cols; c++) path.push(toCell(r, c, cols));
    } else {
      for (let c = cols - 1; c >= 0; c--) path.push(toCell(r, c, cols));
    }
  }
  return path;
}

/**
 * Backbite shuffle: preserves Hamiltonian path property.
 * ~c·N moves mixes the snake toward a random path.
 */
export function backbitePath(
  initial: readonly Cell[],
  moves: number,
  rows: number,
  cols: number,
  rng: Rng,
): Cell[] {
  let path = [...initial];
  const n = path.length;
  if (n === 0) return path;

  const indexOf = new Map<Cell, number>();
  const rebuildIndex = () => {
    indexOf.clear();
    path.forEach((c, i) => indexOf.set(c, i));
  };
  rebuildIndex();

  for (let m = 0; m < moves; m++) {
    const pn = path[n - 1]!;
    const onPathNeighbors = neighbors(pn, rows, cols).filter((q) => indexOf.has(q));
    if (onPathNeighbors.length === 0) continue;

    const q = rng.pick(onPathNeighbors);
    const j = indexOf.get(q)!;
    if (j <= 0 || j >= n - 1) continue;

    const prefix = path.slice(0, j + 1);
    prefix.push(pn);
    const reversed = path.slice(j + 1, n - 1).reverse();
    path = [...prefix, ...reversed];
    rebuildIndex();
  }

  return path;
}

export function buildHamiltonianPath(
  rows: number,
  cols: number,
  rng: Rng,
  mixFactor = 3,
): StitchSolution {
  const snake = snakePath(rows, cols);
  const moves = mixFactor * rows * cols;
  const order = backbitePath(snake, moves, rows, cols, rng);
  return { order };
}

export function isTurn(order: readonly Cell[], index: number, cols: number): boolean {
  if (index <= 0 || index >= order.length - 1) return false;
  const prev = order[index - 1]!;
  const cur = order[index]!;
  const next = order[index + 1]!;
  const dr1 = Math.floor(cur / cols) - Math.floor(prev / cols);
  const dc1 = (cur % cols) - (prev % cols);
  const dr2 = Math.floor(next / cols) - Math.floor(cur / cols);
  const dc2 = (next % cols) - (cur % cols);
  return dr1 !== dr2 || dc1 !== dc2;
}
