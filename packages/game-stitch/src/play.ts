import {
  inBounds,
  isOrthAdjacent,
  isWalled,
  neighbors,
  startCell,
  totalCells,
  wallSet,
  waypointAt,
} from './grid.js';
import { solve } from './solver.js';
import type { Cell, InvalidReason, StitchMove, StitchPlayState, StitchPuzzle } from './types.js';

export function nextExpectedLabel(state: StitchPlayState): number {
  let label = 1;
  for (let i = 1; i < state.path.length; i++) {
    const wp = waypointAt(state.puzzle, state.path[i]!);
    if (wp !== undefined && wp > label) label = wp;
  }
  return label + 1;
}

export function head(state: StitchPlayState): Cell {
  return state.path[state.path.length - 1]!;
}

export function visitedSet(state: StitchPlayState): Set<Cell> {
  return new Set(state.path);
}

export function legalExtends(state: StitchPlayState): Cell[] {
  const { puzzle } = state;
  const walls = wallSet(puzzle.walls);
  const h = head(state);
  const visited = visitedSet(state);
  const expected = nextExpectedLabel(state);
  const out: Cell[] = [];
  for (const n of neighbors(h, puzzle.rows, puzzle.cols)) {
    if (visited.has(n) || isWalled(walls, h, n)) continue;
    const label = waypointAt(puzzle, n);
    if (label !== undefined && label !== expected) continue;
    out.push(n);
  }
  return out;
}

function rejectReason(state: StitchPlayState, to: Cell): InvalidReason | null {
  const { puzzle } = state;
  if (!inBounds(to, puzzle.rows, puzzle.cols)) return 'off-grid';
  const h = head(state);
  if (!isOrthAdjacent(h, to, puzzle.cols)) return 'diagonal';
  if (visitedSet(state).has(to)) return 'revisit';
  const walls = wallSet(puzzle.walls);
  if (isWalled(walls, h, to)) return 'walled';
  const label = waypointAt(puzzle, to);
  const expected = nextExpectedLabel(state);
  if (label !== undefined && label !== expected) return 'out-of-order';
  return null;
}

export function initPlay(puzzle: StitchPuzzle): StitchPlayState {
  return { puzzle, path: [startCell(puzzle)] };
}

export function applyMove(
  state: StitchPlayState,
  move: StitchMove,
): { state: StitchPlayState; valid: boolean; solved: boolean; reason?: InvalidReason } {
  if (move.type === 'reset') {
    const next = initPlay(state.puzzle);
    return { state: next, valid: true, solved: false };
  }

  if (move.type === 'backtrack') {
    if (state.path.length <= 1) {
      return { state, valid: false, solved: false, reason: 'at-start' };
    }
    const next = { puzzle: state.puzzle, path: state.path.slice(0, -1) };
    return { state: next, valid: true, solved: isSolved(next) };
  }

  const reason = rejectReason(state, move.to);
  if (reason) return { state, valid: false, solved: false, reason };

  const next = { puzzle: state.puzzle, path: [...state.path, move.to] };
  return { state: next, valid: true, solved: isSolved(next) };
}

export function isSolved(state: StitchPlayState): boolean {
  if (state.path.length !== totalCells(state.puzzle)) return false;
  const maxLabel = state.puzzle.waypoints.reduce((m, w) => Math.max(m, w.label), 0);
  const end = state.puzzle.waypoints.find((w) => w.label === maxLabel);
  return Boolean(end && state.path[state.path.length - 1] === end.cell);
}

export function canonicalSolution(puzzle: StitchPuzzle): readonly Cell[] {
  const solutions = solve(puzzle, 1);
  return solutions[0]?.order ?? [];
}

export function pathPrefixMatch(path: readonly Cell[], solution: readonly Cell[]): number {
  let j = 0;
  while (j < path.length && j < solution.length && path[j] === solution[j]) j++;
  return j - 1;
}

export function hintMove(state: StitchPlayState): StitchMove | null {
  const solution = canonicalSolution(state.puzzle);
  if (solution.length === 0) return null;

  const forced = legalExtends(state);
  if (forced.length === 1) {
    return { type: 'extend', to: forced[0]! };
  }

  const path = state.path;
  let matches = true;
  for (let i = 0; i < path.length; i++) {
    if (path[i] !== solution[i]) {
      matches = false;
      break;
    }
  }

  if (matches && path.length < solution.length) {
    return { type: 'extend', to: solution[path.length]! };
  }

  const j = Math.max(0, pathPrefixMatch(path, solution));
  if (j < path.length - 1) {
    return { type: 'backtrack' };
  }

  if (path.length < solution.length) {
    return { type: 'extend', to: solution[path.length]! };
  }

  return null;
}
