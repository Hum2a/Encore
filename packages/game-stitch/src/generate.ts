import type { Difficulty, GenerateOptions, Rng } from '@encore/engine-core';
import { buildHamiltonianPath, isTurn } from './backbite.js';
import {
  canonicalEdge,
  edgeKey,
  neighbors,
  pathEdges,
  relabelByPathOrder,
  sortWaypoints,
} from './grid.js';
import { isUnique, solve } from './solver.js';
import type { Cell, WallEdge, Waypoint, StitchPuzzle, StitchSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

export interface BandConfig {
  readonly rowsMin: number;
  readonly rowsMax: number;
  readonly waypointFloor: number;
  readonly waypointCeil: number;
  readonly wallsMin: number;
  readonly wallsMax: number;
}

/** Fixed square sizes per band for fast, predictable generation. */
export const BAND_CONFIG: Record<Difficulty, BandConfig> = {
  easy: { rowsMin: 5, rowsMax: 5, waypointFloor: 5, waypointCeil: 7, wallsMin: 0, wallsMax: 2 },
  medium: {
    rowsMin: 6,
    rowsMax: 6,
    waypointFloor: 5,
    waypointCeil: 6,
    wallsMin: 1,
    wallsMax: 3,
  },
  hard: { rowsMin: 7, rowsMax: 7, waypointFloor: 4, waypointCeil: 6, wallsMin: 2, wallsMax: 5 },
};

function pickSize(_rng: Rng, band: BandConfig): { rows: number; cols: number } {
  const size = band.rowsMin;
  return { rows: size, cols: size };
}

function denseWaypoints(order: readonly Cell[], rng: Rng, cols: number, ceil: number): Set<Cell> {
  const cells = new Set<Cell>();
  // Both Hamiltonian endpoints are always clues: start = 1, end = K after relabel.
  cells.add(order[0]!);
  cells.add(order[order.length - 1]!);
  const step = rng.int(2, 4);
  for (let i = step; i < order.length - 1; i += step) {
    cells.add(order[i]!);
  }
  for (let i = 1; i < order.length - 1; i++) {
    if (isTurn(order, i, cols)) cells.add(order[i]!);
  }
  // Honor band ceiling: keep endpoints, drop excess interior clues deterministically.
  if (cells.size > ceil) {
    const start = order[0]!;
    const end = order[order.length - 1]!;
    const interior = order.filter((c) => cells.has(c) && c !== start && c !== end);
    const keep = new Set<Cell>([start, end]);
    const budget = Math.max(0, ceil - 2);
    for (const c of rng.shuffle(interior).slice(0, budget)) keep.add(c);
    return keep;
  }
  return cells;
}

function seedWalls(
  order: readonly Cell[],
  rows: number,
  cols: number,
  rng: Rng,
  count: number,
): WallEdge[] {
  const used = pathEdges(order);
  const candidates: WallEdge[] = [];
  for (let c = 0; c < rows * cols; c++) {
    for (const n of neighbors(c, rows, cols)) {
      if (c >= n) continue;
      const key = edgeKey(c, n);
      if (!used.has(key)) candidates.push(canonicalEdge(c, n));
    }
  }
  const picked = rng.shuffle(candidates).slice(0, count);
  return picked;
}

function waypointsFromCells(cells: Set<Cell>, order: readonly Cell[]): Waypoint[] {
  const onPath = order.filter((c) => cells.has(c));
  return onPath.map((cell, i) => ({ cell, label: i + 1 }));
}

export function deriveClues(
  solution: StitchSolution,
  rows: number,
  cols: number,
  rng: Rng,
  difficulty: Difficulty,
): StitchPuzzle {
  const band = BAND_CONFIG[difficulty];
  const order = solution.order;
  const wpCells = denseWaypoints(order, rng, cols, band.waypointCeil);
  const wallCount = rng.int(band.wallsMin, band.wallsMax);
  const walls = seedWalls(order, rows, cols, rng, wallCount);
  return {
    rows,
    cols,
    waypoints: waypointsFromCells(wpCells, order),
    walls,
    version: GENERATOR_VERSION,
  };
}

export function minimisePuzzle(
  puzzle: StitchPuzzle,
  canonicalOrder: readonly Cell[],
  rng: Rng,
  waypointFloor: number,
): StitchPuzzle {
  let current: StitchPuzzle = puzzle;
  const startCell = canonicalOrder[0]!;
  const endCell = canonicalOrder[canonicalOrder.length - 1]!;

  const removableWps = current.waypoints.filter((w) => w.cell !== startCell && w.cell !== endCell);
  for (const wp of rng.shuffle(removableWps)) {
    if (current.waypoints.length <= waypointFloor) break;
    const remaining = current.waypoints.filter((w) => w.cell !== wp.cell);
    const relabeled = relabelByPathOrder(canonicalOrder, remaining);
    if (relabeled.length < waypointFloor) continue;
    // Endpoints must survive relabel as 1 and K.
    if (relabeled[0]?.cell !== startCell) continue;
    if (relabeled[relabeled.length - 1]?.cell !== endCell) continue;
    const trial: StitchPuzzle = { ...current, waypoints: sortWaypoints(relabeled) };
    if (isUnique(trial)) current = trial;
  }

  const shuffledWalls = rng.shuffle([...current.walls]);
  for (const wall of shuffledWalls) {
    const trial: StitchPuzzle = {
      ...current,
      walls: current.walls.filter((w) => !(w.a === wall.a && w.b === wall.b)),
    };
    if (isUnique(trial)) current = trial;
  }

  return current;
}

export function addConstraint(
  puzzle: StitchPuzzle,
  solutions: StitchSolution[],
  canonicalOrder: readonly Cell[],
): StitchPuzzle {
  const alt = solutions.find((s) => s.order.join(',') !== canonicalOrder.join(','));
  if (!alt) return puzzle;

  // First index where the alternate Hamiltonian order diverges from canonical.
  let diverge = 0;
  const n = Math.min(alt.order.length, canonicalOrder.length);
  while (diverge < n && alt.order[diverge] === canonicalOrder[diverge]) diverge++;

  // Prefer a new waypoint on the canonical cell at the divergence (relabeled by path order).
  if (diverge < canonicalOrder.length) {
    const cell = canonicalOrder[diverge]!;
    if (!puzzle.waypoints.some((w) => w.cell === cell)) {
      const waypoints = [...puzzle.waypoints, { cell, label: puzzle.waypoints.length + 1 }];
      return { ...puzzle, waypoints: sortWaypoints(relabelByPathOrder(canonicalOrder, waypoints)) };
    }
  }

  // Wall an alternate edge that is not on the intended path.
  const used = pathEdges(canonicalOrder);
  for (let i = 1; i < alt.order.length; i++) {
    const a = alt.order[i - 1]!;
    const b = alt.order[i]!;
    const key = edgeKey(a, b);
    if (!used.has(key) && !puzzle.walls.some((w) => edgeKey(w.a, w.b) === key)) {
      return { ...puzzle, walls: [...puzzle.walls, canonicalEdge(a, b)] };
    }
  }

  return puzzle;
}

export function buildFullSolution(rng: Rng, rows: number, cols: number): StitchSolution {
  return buildHamiltonianPath(rows, cols, rng);
}

export function generatePuzzle(
  opts: GenerateOptions,
  rng: Rng,
): { puzzle: StitchPuzzle; solution: StitchSolution } {
  const band = BAND_CONFIG[opts.difficulty];
  const { rows, cols } = pickSize(rng, band);
  const canonical = buildFullSolution(rng, rows, cols);
  let puzzle = deriveClues(canonical, rows, cols, rng, opts.difficulty);
  puzzle = minimisePuzzle(puzzle, canonical.order, rng, band.waypointFloor);

  for (let tighten = 0; tighten < 32; tighten++) {
    const solutions = solve(puzzle, 2);
    if (solutions.length === 1) {
      return { puzzle, solution: canonical };
    }
    if (solutions.length === 0) break;
    puzzle = addConstraint(puzzle, solutions, canonical.order);
  }

  throw new Error('Failed to tighten puzzle to unique solution');
}
