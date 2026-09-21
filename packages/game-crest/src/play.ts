import type { MoveResult } from '@encore/engine-core';
import { cloneGrid, isSafePlacement, keepsGivens } from './rules.js';
import { cellCount, type CrestMove, type CrestPlayState, type CrestPuzzle } from './types.js';

function snapshot(state: CrestPlayState) {
  return { board: [...state.board], selected: state.selected };
}

function pushHistory(state: CrestPlayState): CrestPlayState {
  return { ...state, history: [...state.history, snapshot(state)] };
}

function reject(state: CrestPlayState, reason: string): MoveResult<CrestPlayState> {
  return { state, valid: false, solved: false, reason };
}

export function initPlay(puzzle: CrestPuzzle, solutionGrid: readonly number[]): CrestPlayState {
  return {
    puzzle,
    solution: [...solutionGrid],
    board: cloneGrid(puzzle.givens),
    selected: null,
    history: [],
  };
}

export function isSolved(state: CrestPlayState): boolean {
  return (
    keepsGivens(state.board, state.puzzle.givens) && isSafePlacement(state.board, state.puzzle.size)
  );
}

function writeCell(state: CrestPlayState, cell: number, value: 0 | 1): MoveResult<CrestPlayState> {
  const n = cellCount(state.puzzle.size);
  if (cell < 0 || cell >= n) return reject(state, 'bad-cell');
  if ((state.puzzle.givens[cell] ?? 0) === 1) return reject(state, 'given');
  if ((state.board[cell] ?? 0) === value) {
    return { state: { ...state, selected: cell }, valid: true, solved: isSolved(state) };
  }
  const base = pushHistory(state);
  const board = cloneGrid(base.board);
  board[cell] = value;
  const next = { ...base, board, selected: cell };
  return { state: next, valid: true, solved: isSolved(next) };
}

export function applyMove(state: CrestPlayState, move: CrestMove): MoveResult<CrestPlayState> {
  const n = cellCount(state.puzzle.size);
  switch (move.type) {
    case 'select': {
      if (move.cell != null && (move.cell < 0 || move.cell >= n)) return reject(state, 'bad-cell');
      return { state: { ...state, selected: move.cell }, valid: true, solved: isSolved(state) };
    }
    case 'toggle': {
      if (state.selected == null) return reject(state, 'no-selection');
      const next = (state.board[state.selected] ?? 0) === 1 ? 0 : 1;
      return writeCell(state, state.selected, next);
    }
    case 'place':
      return writeCell(state, move.cell, move.value);
    case 'undo': {
      if (!state.history.length) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: CrestPlayState = {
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
      return reject(state, 'bad-cell');
  }
}

export function hintMove(state: CrestPlayState): CrestMove | null {
  const n = cellCount(state.puzzle.size);
  for (let cell = 0; cell < n; cell++) {
    if ((state.puzzle.givens[cell] ?? 0) === 1) continue;
    if ((state.board[cell] ?? 0) === 1 && (state.solution[cell] ?? 0) !== 1) {
      return { type: 'place', cell, value: 0 };
    }
  }
  for (let cell = 0; cell < n; cell++) {
    if ((state.board[cell] ?? 0) === 0 && (state.solution[cell] ?? 0) === 1) {
      return { type: 'place', cell, value: 1 };
    }
  }
  return null;
}
