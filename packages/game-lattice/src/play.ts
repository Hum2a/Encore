import type { MoveResult } from '@encore/engine-core';
import {
  allConflicts,
  canPlace,
  clearNoteDigit,
  cloneGrid,
  emptyGrid,
  peerCells,
  toggleNoteBit,
} from './grid.js';
import {
  CELL_COUNT,
  type Digit,
  type LatticeMove,
  type LatticePlayState,
  type LatticePuzzle,
} from './types.js';

function snapshot(state: LatticePlayState) {
  return {
    board: [...state.board],
    notes: [...state.notes],
    selected: state.selected,
    notesMode: state.notesMode,
  };
}

function pushHistory(state: LatticePlayState): LatticePlayState {
  return {
    ...state,
    history: [...state.history, snapshot(state)],
  };
}

function reject(state: LatticePlayState, reason: string): MoveResult<LatticePlayState> {
  return { state, valid: false, solved: false, reason };
}

export function initPlay(puzzle: LatticePuzzle, solutionGrid: readonly number[]): LatticePlayState {
  return {
    puzzle,
    solution: [...solutionGrid],
    board: cloneGrid(puzzle.givens),
    notes: emptyGrid(),
    selected: null,
    notesMode: false,
    history: [],
  };
}

export function isSolved(state: LatticePlayState): boolean {
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] !== state.solution[i]) return false;
  }
  return allConflicts(state.board).size === 0;
}

export function applyMove(
  state: LatticePlayState,
  move: LatticeMove,
): MoveResult<LatticePlayState> {
  switch (move.type) {
    case 'select': {
      if (move.cell != null && (move.cell < 0 || move.cell >= CELL_COUNT)) {
        return reject(state, 'bad-cell');
      }
      return {
        state: { ...state, selected: move.cell },
        valid: true,
        solved: isSolved(state),
      };
    }
    case 'setNotesMode': {
      return {
        state: { ...state, notesMode: move.on },
        valid: true,
        solved: isSolved(state),
      };
    }
    case 'setDigit': {
      const cell = state.selected;
      if (cell == null) return reject(state, 'no-selection');
      if ((state.puzzle.givens[cell] ?? 0) > 0) return reject(state, 'given');
      const digit = move.digit;
      if (digit < 1 || digit > 6) return reject(state, 'bad-digit');

      const base = pushHistory(state);
      const board = cloneGrid(base.board);
      board[cell] = digit;
      const notes = clearNoteDigit(base.notes, digit, [cell, ...peerCells(cell)]);
      notes[cell] = 0;
      const next = { ...base, board, notes, selected: cell };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'toggleNote': {
      const cell = state.selected;
      if (cell == null) return reject(state, 'no-selection');
      if ((state.puzzle.givens[cell] ?? 0) > 0) return reject(state, 'given');
      if ((state.board[cell] ?? 0) > 0) return reject(state, 'bad-digit');
      const digit = move.digit;
      if (digit < 1 || digit > 6) return reject(state, 'bad-digit');

      const base = pushHistory(state);
      const notes = [...base.notes];
      notes[cell] = toggleNoteBit(notes[cell] ?? 0, digit);
      const next = { ...base, notes, selected: cell };
      return { state: next, valid: true, solved: false };
    }
    case 'erase': {
      const cell = state.selected;
      if (cell == null) return reject(state, 'no-selection');
      if ((state.puzzle.givens[cell] ?? 0) > 0) return reject(state, 'given');
      if ((state.board[cell] ?? 0) === 0 && (state.notes[cell] ?? 0) === 0) {
        return { state, valid: true, solved: isSolved(state) };
      }
      const base = pushHistory(state);
      const board = cloneGrid(base.board);
      const notes = [...base.notes];
      board[cell] = 0;
      notes[cell] = 0;
      const next = { ...base, board, notes };
      return { state: next, valid: true, solved: false };
    }
    case 'place': {
      const { cell, digit } = move;
      if (cell < 0 || cell >= CELL_COUNT) return reject(state, 'bad-cell');
      if ((state.puzzle.givens[cell] ?? 0) > 0) return reject(state, 'given');
      if (digit < 1 || digit > 6) return reject(state, 'bad-digit');
      const base = pushHistory(state);
      const board = cloneGrid(base.board);
      board[cell] = digit;
      const notes = clearNoteDigit(base.notes, digit, [cell, ...peerCells(cell)]);
      notes[cell] = 0;
      const next = { ...base, board, notes, selected: cell };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'undo': {
      if (!state.history.length) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: LatticePlayState = {
        ...state,
        board: [...prev.board],
        notes: [...prev.notes],
        selected: prev.selected,
        notesMode: prev.notesMode,
        history: state.history.slice(0, -1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset': {
      return {
        state: initPlay(state.puzzle, state.solution),
        valid: true,
        solved: false,
      };
    }
    default:
      return reject(state, 'bad-digit');
  }
}

export function hintMove(state: LatticePlayState): LatticeMove | null {
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((state.board[cell] ?? 0) > 0) continue;
    const opts: Digit[] = [];
    for (let d = 1; d <= 6; d++) {
      if (canPlace(state.board, cell, d)) opts.push(d as Digit);
    }
    if (opts.length === 1) {
      return { type: 'place', cell, digit: opts[0]! };
    }
  }
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((state.board[cell] ?? 0) > 0) continue;
    const digit = state.solution[cell] as Digit;
    if (digit >= 1 && digit <= 6) return { type: 'place', cell, digit };
  }
  return null;
}
