import type { MoveResult } from '@encore/engine-core';
import type { NeedleMove, NeedlePlayState, NeedlePuzzle } from './types.js';

function snapshot(state: NeedlePlayState) {
  return { eliminated: [...state.eliminated], picked: state.picked };
}

function pushHistory(state: NeedlePlayState): NeedlePlayState {
  return { ...state, history: [...state.history, snapshot(state)] };
}

function reject(state: NeedlePlayState, reason: string): MoveResult<NeedlePlayState> {
  return { state, valid: false, solved: false, reason };
}

export function initPlay(
  puzzle: NeedlePuzzle,
  solutionIndex: number,
  categoryId: string,
): NeedlePlayState {
  return {
    puzzle,
    solutionIndex,
    categoryId,
    eliminated: [],
    picked: null,
    history: [],
  };
}

export function isSolved(state: NeedlePlayState): boolean {
  return state.picked === state.solutionIndex;
}

export function applyMove(state: NeedlePlayState, move: NeedleMove): MoveResult<NeedlePlayState> {
  const n = state.puzzle.choices.length;
  switch (move.type) {
    case 'choose': {
      if (move.index < 0 || move.index >= n) return reject(state, 'bad-choice');
      if (state.eliminated.includes(move.index)) return reject(state, 'eliminated');
      if (move.index !== state.solutionIndex) return reject(state, 'decoy');
      const base = pushHistory(state);
      const next = { ...base, picked: move.index };
      return { state: next, valid: true, solved: true };
    }
    case 'eliminate': {
      if (move.index < 0 || move.index >= n) return reject(state, 'bad-choice');
      if (move.index === state.solutionIndex) return reject(state, 'answer');
      if (state.eliminated.includes(move.index)) {
        return { state, valid: true, solved: isSolved(state) };
      }
      const base = pushHistory(state);
      const next = { ...base, eliminated: [...base.eliminated, move.index] };
      return { state: next, valid: true, solved: false };
    }
    case 'undo': {
      if (!state.history.length) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: NeedlePlayState = {
        ...state,
        eliminated: [...prev.eliminated],
        picked: prev.picked,
        history: state.history.slice(0, -1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset':
      return {
        state: initPlay(state.puzzle, state.solutionIndex, state.categoryId),
        valid: true,
        solved: false,
      };
    default:
      return reject(state, 'bad-choice');
  }
}

export function hintMove(state: NeedlePlayState): NeedleMove | null {
  for (let i = 0; i < state.puzzle.choices.length; i++) {
    if (i === state.solutionIndex) continue;
    if (state.eliminated.includes(i)) continue;
    return { type: 'eliminate', index: i };
  }
  return null;
}
