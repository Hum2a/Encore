import type { MoveResult } from '@encore/engine-core';
import { canPlace, cloneGrid, isLegalComplete } from './rules.js';
import {
  cellCount,
  type PolarMove,
  type PolarPlayState,
  type PolarPuzzle,
  type PolarTile,
} from './types.js';

function snapshot(state: PolarPlayState) {
  return { board: [...state.board], selected: state.selected };
}

function pushHistory(state: PolarPlayState): PolarPlayState {
  return { ...state, history: [...state.history, snapshot(state)] };
}

function reject(state: PolarPlayState, reason: string): MoveResult<PolarPlayState> {
  return { state, valid: false, solved: false, reason };
}

export function initPlay(puzzle: PolarPuzzle, solutionGrid: readonly number[]): PolarPlayState {
  return {
    puzzle,
    solution: [...solutionGrid],
    board: cloneGrid(puzzle.givens),
    selected: null,
    history: [],
  };
}

export function isSolved(state: PolarPlayState): boolean {
  return isLegalComplete(state.board, state.puzzle.size);
}

function writeCell(
  state: PolarPlayState,
  cell: number,
  value: PolarTile,
): MoveResult<PolarPlayState> {
  const n = cellCount(state.puzzle.size);
  if (cell < 0 || cell >= n) return reject(state, 'bad-cell');
  if ((state.puzzle.givens[cell] ?? 0) > 0) return reject(state, 'given');
  if (value !== 0 && value !== 1 && value !== 2) return reject(state, 'bad-value');
  if ((state.board[cell] ?? 0) === value) {
    return { state: { ...state, selected: cell }, valid: true, solved: isSolved(state) };
  }
  const base = pushHistory(state);
  const board = cloneGrid(base.board);
  board[cell] = value;
  const next = { ...base, board, selected: cell };
  return { state: next, valid: true, solved: isSolved(next) };
}

export function applyMove(state: PolarPlayState, move: PolarMove): MoveResult<PolarPlayState> {
  const n = cellCount(state.puzzle.size);
  switch (move.type) {
    case 'select': {
      if (move.cell != null && (move.cell < 0 || move.cell >= n)) return reject(state, 'bad-cell');
      return { state: { ...state, selected: move.cell }, valid: true, solved: isSolved(state) };
    }
    case 'paint': {
      if (state.selected == null) return reject(state, 'no-selection');
      return writeCell(state, state.selected, move.value);
    }
    case 'erase': {
      if (state.selected == null) return reject(state, 'no-selection');
      return writeCell(state, state.selected, 0);
    }
    case 'place':
      return writeCell(state, move.cell, move.value);
    case 'undo': {
      if (!state.history.length) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: PolarPlayState = {
        ...state,
        board: [...prev.board],
        selected: prev.selected,
        history: state.history.slice(0, -1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset':
      return { state: initPlay(state.puzzle, state.solution), valid: true, solved: false };
    default:
      return reject(state, 'bad-value');
  }
}

export function hintMove(state: PolarPlayState): PolarMove | null {
  const size = state.puzzle.size;
  const n = cellCount(size);
  for (let cell = 0; cell < n; cell++) {
    if ((state.puzzle.givens[cell] ?? 0) > 0) continue;
    const have = state.board[cell] ?? 0;
    const want = state.solution[cell] ?? 0;
    if (have !== 0 && have !== want) return { type: 'place', cell, value: 0 };
  }
  for (let cell = 0; cell < n; cell++) {
    if ((state.board[cell] ?? 0) !== 0) continue;
    const opts: Array<1 | 2> = [];
    if (canPlace(state.board, cell, 1, size)) opts.push(1);
    if (canPlace(state.board, cell, 2, size)) opts.push(2);
    if (opts.length === 1) return { type: 'place', cell, value: opts[0]! };
  }
  for (let cell = 0; cell < n; cell++) {
    if ((state.board[cell] ?? 0) !== 0) continue;
    const want = state.solution[cell];
    if (want === 1 || want === 2) return { type: 'place', cell, value: want };
  }
  return null;
}
