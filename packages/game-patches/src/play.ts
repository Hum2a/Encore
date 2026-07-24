import type { Hint, MoveResult } from '@encore/engine-core';
import { coversAll, matchesClue, rectInGrid, rectsEqual, rectsOverlap } from './rect.js';
import { solve } from './solver.js';
import type { InvalidReason, PatchesMove, PatchesPlayState, PatchesPuzzle, Rect } from './types.js';

export function initPlay(puzzle: PatchesPuzzle): PatchesPlayState {
  return {
    puzzle,
    regions: puzzle.clues.map(() => null),
    selected: null,
    history: [],
  };
}

function pushHistory(state: PatchesPlayState, regions: readonly (Rect | null)[]): PatchesPlayState {
  return {
    ...state,
    regions,
    history: [...state.history, state.regions],
  };
}

function reject(state: PatchesPlayState, reason: InvalidReason): MoveResult<PatchesPlayState> {
  return { state, valid: false, solved: false, reason };
}

export function applyMove(
  state: PatchesPlayState,
  move: PatchesMove,
): MoveResult<PatchesPlayState> {
  const { puzzle } = state;

  switch (move.type) {
    case 'select': {
      if (move.clueIndex < 0 || move.clueIndex >= puzzle.clues.length) {
        return reject(state, 'bad-seed');
      }
      return {
        state: { ...state, selected: move.clueIndex },
        valid: true,
        solved: isSolved(state),
      };
    }
    case 'setRect': {
      const { clueIndex, rect } = move;
      if (clueIndex < 0 || clueIndex >= puzzle.clues.length) {
        return reject(state, 'bad-seed');
      }
      if (!rectInGrid(rect, puzzle.rows, puzzle.cols)) {
        return reject(state, 'off-grid');
      }
      const clue = puzzle.clues[clueIndex]!;
      if (!matchesClue(rect, clue, puzzle.cols)) {
        if (clue.size != null && (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1) !== clue.size) {
          return reject(state, 'bad-size');
        }
        return reject(state, 'bad-shape');
      }
      for (let i = 0; i < state.regions.length; i++) {
        if (i === clueIndex) continue;
        const other = state.regions[i];
        if (other && rectsOverlap(rect, other)) return reject(state, 'overlap');
      }
      const nextRegions = state.regions.map((r, i) => (i === clueIndex ? rect : r));
      const next = pushHistory({ ...state, selected: clueIndex }, nextRegions);
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'clear': {
      if (move.clueIndex < 0 || move.clueIndex >= puzzle.clues.length) {
        return reject(state, 'bad-seed');
      }
      if (state.regions[move.clueIndex] == null) {
        return { state, valid: true, solved: isSolved(state) };
      }
      const nextRegions = state.regions.map((r, i) => (i === move.clueIndex ? null : r));
      const next = pushHistory(state, nextRegions);
      return { state: next, valid: true, solved: false };
    }
    case 'undo': {
      if (state.history.length === 0) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: PatchesPlayState = {
        ...state,
        regions: prev,
        history: state.history.slice(0, -1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset': {
      const next = initPlay(puzzle);
      return { state: next, valid: true, solved: false };
    }
    default: {
      const _exhaustive: never = move;
      void _exhaustive;
      return reject(state, 'bad-seed');
    }
  }
}

export function isSolved(state: PatchesPlayState): boolean {
  const { puzzle, regions } = state;
  if (regions.some((r) => r == null)) return false;
  for (let i = 0; i < regions.length; i++) {
    if (!matchesClue(regions[i]!, puzzle.clues[i]!, puzzle.cols)) return false;
  }
  return coversAll(regions, puzzle.rows, puzzle.cols);
}

export function hintMove(state: PatchesPlayState): Hint<PatchesMove> | null {
  const solutions = solve(state.puzzle, 1);
  const solution = solutions[0];
  if (!solution) return null;

  for (let i = 0; i < solution.regions.length; i++) {
    const want = solution.regions[i]!;
    const have = state.regions[i];
    if (have == null || !rectsEqual(have, want)) {
      return {
        move: { type: 'setRect', clueIndex: i, rect: want },
        reason: 'Place the unique rectangle for this seed',
      };
    }
  }
  return null;
}
