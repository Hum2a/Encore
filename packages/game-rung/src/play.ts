import type { MoveResult } from '@encore/engine-core';
import { isRungWord, letterDistance } from './graph.js';
import { WORD_LENGTH, type RungMove, type RungPlayState, type RungPuzzle } from './types.js';

function snapshot(state: RungPlayState) {
  return { words: [...state.words], selected: state.selected };
}

function pushHistory(state: RungPlayState): RungPlayState {
  return { ...state, history: [...state.history, snapshot(state)] };
}

function reject(state: RungPlayState, reason: string): MoveResult<RungPlayState> {
  return { state, valid: false, solved: false, reason };
}

export function blankWords(puzzle: RungPuzzle): string[] {
  return Array.from({ length: puzzle.length }, (_, i) => {
    if (i === 0) return puzzle.start;
    if (i === puzzle.length - 1) return puzzle.end;
    return '';
  });
}

export function initPlay(puzzle: RungPuzzle, solution: readonly string[]): RungPlayState {
  return {
    puzzle,
    solution: [...solution],
    words: blankWords(puzzle),
    selected: 1,
    history: [],
  };
}

export function isSolved(state: RungPlayState): boolean {
  const { words, puzzle } = state;
  if (words.length !== puzzle.length) return false;
  if (words[0] !== puzzle.start || words[words.length - 1] !== puzzle.end) return false;
  for (let i = 0; i < words.length; i++) {
    const word = words[i] ?? '';
    if (!isRungWord(word)) return false;
    if (i > 0 && letterDistance(words[i - 1]!, word) !== 1) return false;
  }
  return true;
}

function normalize(word: string): string {
  return word.trim().toUpperCase();
}

export function applyMove(state: RungPlayState, move: RungMove): MoveResult<RungPlayState> {
  switch (move.type) {
    case 'select': {
      if (move.index <= 0 || move.index >= state.puzzle.length - 1) return reject(state, 'locked');
      return { state: { ...state, selected: move.index }, valid: true, solved: isSolved(state) };
    }
    case 'setWord': {
      const index = move.index;
      if (index <= 0 || index >= state.puzzle.length - 1) return reject(state, 'locked');
      const word = normalize(move.word);
      if (word.length !== WORD_LENGTH || !isRungWord(word)) return reject(state, 'not-word');
      const prev = state.words[index - 1] ?? '';
      if (!prev) return reject(state, 'gap');
      if (letterDistance(prev, word) !== 1) return reject(state, 'distance');
      const next = state.words[index + 1] ?? '';
      if (next && letterDistance(word, next) !== 1) return reject(state, 'distance');
      if ((state.words[index] ?? '') === word) {
        return { state: { ...state, selected: index }, valid: true, solved: isSolved(state) };
      }
      const base = pushHistory(state);
      const words = [...base.words];
      words[index] = word;
      const nextState = { ...base, words, selected: index };
      return { state: nextState, valid: true, solved: isSolved(nextState) };
    }
    case 'undo': {
      if (!state.history.length) return reject(state, 'empty-history');
      const prev = state.history[state.history.length - 1]!;
      const next: RungPlayState = {
        ...state,
        words: [...prev.words],
        selected: prev.selected,
        history: state.history.slice(0, -1),
      };
      return { state: next, valid: true, solved: isSolved(next) };
    }
    case 'reset':
      return { state: initPlay(state.puzzle, state.solution), valid: true, solved: false };
    default:
      return reject(state, 'not-word');
  }
}

export function hintMove(state: RungPlayState): RungMove | null {
  for (let i = 1; i < state.puzzle.length - 1; i++) {
    if ((state.words[i] ?? '') !== (state.solution[i] ?? '')) {
      return { type: 'setWord', index: i, word: state.solution[i]! };
    }
  }
  return null;
}
