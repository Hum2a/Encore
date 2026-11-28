import type { MoveResult } from '@encore/engine-core';
import { solveFrom } from './solver.js';
import {
  applyMergeCells,
  areAdjacent,
  canMergeTiles,
  countTiles,
  hasLegalMerge,
  isSingleTile,
  isWildcard,
  legalMerges,
} from './tiles.js';
import type {
  MeldCell,
  MeldMerge,
  MeldMove,
  MeldPlayState,
  MeldPuzzle,
  MeldSnapshot,
} from './types.js';

/** Player-facing reject copy, keyed by `MoveResult.reason`. */
export const MELD_REJECT_COPY: Readonly<Record<string, string>> = {
  'no-tile': 'Pick a numbered tile first.',
  empty: 'That square is empty.',
  'not-adjacent': 'Tiles have to touch side by side.',
  mismatch: 'Those numbers do not match.',
  'wildcard-pair': 'Two wildcards cannot merge.',
  'empty-history': 'Nothing to undo yet.',
};

export function initPlay(puzzle: MeldPuzzle): MeldPlayState {
  return {
    puzzle,
    cells: [...puzzle.cells],
    selected: null,
    history: [],
    merges: 0,
  };
}

export function isSolved(state: MeldPlayState): boolean {
  return isSingleTile(state.cells);
}

/** A dead end: more than one tile left but no legal merge anywhere. */
export function isStuck(state: MeldPlayState): boolean {
  return !isSolved(state) && !hasLegalMerge(state.puzzle.size, state.cells);
}

export function tilesLeft(state: MeldPlayState): number {
  return countTiles(state.cells);
}

function snapshot(state: MeldPlayState): MeldSnapshot {
  return { cells: [...state.cells], selected: state.selected };
}

function reject(state: MeldPlayState, reason: string): MoveResult<MeldPlayState> {
  return { state, valid: false, solved: isSolved(state), reason };
}

function rejectReason(size: number, cells: readonly MeldCell[], from: number, to: number): string {
  if (!cells[from] || !cells[to]) return 'empty';
  const a = cells[from]!;
  const b = cells[to]!;
  if (isWildcard(a) && isWildcard(b)) return 'wildcard-pair';
  if (!areAdjacent(size, from, to)) return 'not-adjacent';
  return 'mismatch';
}

export function applyMove(state: MeldPlayState, move: MeldMove): MoveResult<MeldPlayState> {
  switch (move.type) {
    case 'select': {
      if (!Number.isInteger(move.cell) || move.cell < 0 || move.cell >= state.cells.length) {
        return reject(state, 'empty');
      }
      if (!state.cells[move.cell]) return reject(state, 'empty');
      return {
        state: { ...state, selected: move.cell },
        valid: true,
        solved: isSolved(state),
      };
    }
    case 'clearSelection':
      return {
        state: state.selected == null ? state : { ...state, selected: null },
        valid: true,
        solved: isSolved(state),
      };
    case 'merge': {
      const { from, to } = move;
      if (
        !Number.isInteger(from) ||
        !Number.isInteger(to) ||
        from < 0 ||
        to < 0 ||
        from >= state.cells.length ||
        to >= state.cells.length
      ) {
        return reject(state, 'empty');
      }
      if (!state.cells[from]) return reject(state, 'no-tile');
      if (!state.cells[to]) return reject(state, 'empty');
      if (!canMergeTiles(state.puzzle.size, state.cells, from, to)) {
        return reject(state, rejectReason(state.puzzle.size, state.cells, from, to));
      }
      const next: MeldPlayState = {
        ...state,
        cells: applyMergeCells(state.puzzle.size, state.cells, from, to),
        selected: null,
        history: [...state.history, snapshot(state)],
        merges: state.merges + 1,
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'undo': {
      if (state.history.length === 0) return reject(state, 'empty-history');
      const previous = state.history[state.history.length - 1]!;
      const next: MeldPlayState = {
        ...state,
        cells: [...previous.cells],
        selected: previous.selected,
        history: state.history.slice(0, -1),
        merges: Math.max(0, state.merges - 1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset':
      return { state: initPlay(state.puzzle), valid: true, solved: false };
    default:
      return reject(state, 'mismatch');
  }
}

/**
 * Replay a recorded merge list from the puzzle start. Used to verify that a
 * generated reference finish really clears the board.
 */
export function replayMoves(puzzle: MeldPuzzle, moves: readonly MeldMerge[]): boolean {
  let cells: readonly MeldCell[] = puzzle.cells;
  for (const move of moves) {
    if (!canMergeTiles(puzzle.size, cells, move.from, move.to)) return false;
    cells = applyMergeCells(puzzle.size, cells, move.from, move.to);
  }
  return isSingleTile(cells);
}

/**
 * A guaranteed-progress merge when the search finds a finish, otherwise any
 * legal merge so the hint still helps.
 */
export function hintMove(state: MeldPlayState): MeldMove | null {
  if (isSolved(state)) return null;
  const finish = solveFrom(state.puzzle.size, state.cells, 1)[0];
  const first = finish?.moves[0] ?? legalMerges(state.puzzle.size, state.cells)[0];
  if (!first) return null;
  return { type: 'merge', from: first.from, to: first.to };
}
