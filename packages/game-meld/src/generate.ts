import {
  makeRng,
  retrySeed,
  type GenerateOptions,
  type Generated,
  type Rng,
} from '@encore/engine-core';
import { replayMoves } from './play.js';
import { clearsWithin } from './solver.js';
import { addTile, multiplyTile, neighbors4, numberTile } from './tiles.js';
import {
  GENERATOR_VERSION,
  shapeForDifficulty,
  type MeldCell,
  type MeldMerge,
  type MeldPuzzle,
  type MeldShape,
  type MeldSolution,
} from './types.js';

type Build = {
  readonly cells: readonly MeldCell[];
  /** Splits in creation order; the reverse order is a valid finish. */
  readonly moves: readonly MeldMerge[];
};

/** Attempts before generation gives up on a seed. */
const BUILD_ATTEMPTS = 96;

/**
 * Reverse-split construction.
 *
 * Start with one root tile. Every split replaces a number tile with two tiles
 * whose merge reproduces it, so replaying the splits backwards always clears
 * the board:
 * - plain: `v` becomes `v/2` and `v/2`
 * - add: `v` becomes `v - a` and an `+a` wildcard
 * - multiply: `v` becomes `v/2` and an `x2` wildcard
 *
 * Only even values split, so every tile value stays a whole number and a plain
 * split is always available while a tile is at least 2.
 */
function build(rng: Rng, shape: MeldShape): Build | null {
  const total = shape.size * shape.size;
  if (shape.tiles < 4 || shape.tiles > total || shape.root < 4) return null;

  const cells: MeldCell[] = Array.from({ length: total }, () => null);
  const values = new Map<number, number>();
  const rootCell = rng.int(0, total - 1);
  cells[rootCell] = numberTile(shape.root);
  values.set(rootCell, shape.root);

  const splits: MeldMerge[] = [];
  const splitCount = shape.tiles - 1;

  // Spread wildcard slots through the build instead of clustering them.
  const wildcardSteps: number[] = [];
  for (let j = 0; j < shape.wildcards; j++) {
    wildcardSteps.push(Math.floor(((j + 1) * splitCount) / (shape.wildcards + 1)));
  }
  let wildcardCursor = 0;

  for (let step = 0; step < splitCount; step++) {
    const options: Array<{ cell: number; value: number; free: number[] }> = [];
    for (const [cell, value] of values) {
      if (value < 2 || value % 2 !== 0) continue;
      const free = neighbors4(shape.size, cell).filter((n) => cells[n] === null);
      if (free.length > 0) options.push({ cell, value, free });
    }
    if (options.length === 0) return null;

    const option = rng.pick(options);
    const dest = rng.pick(option.free);
    const value = option.value;

    const wildcardDue =
      wildcardCursor < wildcardSteps.length && step >= wildcardSteps[wildcardCursor]!;
    if (wildcardDue && value >= 4) {
      wildcardCursor += 1;
      if (rng.next() < 0.5) {
        const amounts = [2, 4].filter((amount) => value - amount >= 2);
        const amount = amounts.length > 0 ? rng.pick(amounts) : 0;
        if (amount > 0) {
          cells[option.cell] = numberTile(value - amount);
          values.set(option.cell, value - amount);
          cells[dest] = addTile(amount);
          splits.push({ from: dest, to: option.cell });
          continue;
        }
      }
      cells[option.cell] = numberTile(value / 2);
      values.set(option.cell, value / 2);
      cells[dest] = multiplyTile(2);
      splits.push({ from: dest, to: option.cell });
      continue;
    }

    const half = value / 2;
    cells[option.cell] = numberTile(half);
    values.set(option.cell, half);
    cells[dest] = numberTile(half);
    values.set(dest, half);
    splits.push({ from: dest, to: option.cell });
  }

  return { cells, moves: [...splits].reverse() };
}

export function generatePuzzle(opts: GenerateOptions): Generated<MeldPuzzle, MeldSolution> {
  const shape = shapeForDifficulty(opts.difficulty);
  for (let attempt = 0; attempt < BUILD_ATTEMPTS; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const built = build(makeRng(seed), shape);
    if (!built) continue;
    const puzzle: MeldPuzzle = {
      version: GENERATOR_VERSION,
      size: shape.size,
      cells: built.cells,
    };
    // Construction should always clear; verify instead of trusting it, and keep
    // only boards the solver clears quickly so hints stay instant.
    if (!replayMoves(puzzle, built.moves)) continue;
    if (!clearsWithin(puzzle.size, puzzle.cells)) continue;
    return { puzzle, solution: { moves: built.moves } };
  }
  throw new Error(`Meld generation exhausted budget for seed ${opts.seed}`);
}
