import type { MoveResult } from '@encore/engine-core';
import { effectiveMaxGuesses, glyphDrillForcesHardMode, isGlyphDrillId } from './drills.js';
import { isValidGuess } from './dictionary/lists.js';
import { violatesHardMode } from './hard-mode.js';
import { markGuess } from './mark.js';
import { findRevealedViolation } from './scaffold.js';
import type { GlyphDrillId, GlyphMove, GlyphPlayState, GlyphPuzzle } from './types.js';

function reject(state: GlyphPlayState, reason: string): MoveResult<GlyphPlayState> {
  return { state, valid: false, solved: false, failed: state.status === 'lost', reason };
}

function normalizeDrill(raw: GlyphDrillId | null | undefined): GlyphDrillId | null {
  if (raw == null) return null;
  return isGlyphDrillId(raw) ? raw : null;
}

export function initPlay(puzzle: GlyphPuzzle): GlyphPlayState {
  return {
    puzzle,
    hardMode: false,
    drill: null,
    draft: '',
    guesses: [],
    boards: puzzle.answers.map(() => ({ marks: [], solved: false })),
    status: 'playing',
    revealedConstraintCount: 0,
  };
}

export function isSolved(state: GlyphPlayState): boolean {
  return state.status === 'won';
}

export function isFailed(state: GlyphPlayState): boolean {
  return state.status === 'lost';
}

export function applyMove(state: GlyphPlayState, move: GlyphMove): MoveResult<GlyphPlayState> {
  if (state.status !== 'playing' && move.type !== 'reset') {
    return reject(state, 'locked');
  }

  switch (move.type) {
    case 'configure': {
      if (state.guesses.length > 0) return reject(state, 'locked');
      const drill =
        move.drill !== undefined ? normalizeDrill(move.drill) : (state.drill ?? null);
      const hardMode = Boolean(move.hardMode) || glyphDrillForcesHardMode(drill);
      return {
        state: { ...state, hardMode, drill },
        valid: true,
        solved: false,
      };
    }
    case 'type': {
      const letter = move.letter.toUpperCase();
      if (!/^[A-Z]$/.test(letter)) return reject(state, 'bad-letter');
      let draft = state.draft;
      const lastGuess = state.guesses[state.guesses.length - 1];
      if (draft.length >= state.puzzle.wordLength) {
        // Torn persist / ref clobber can leave the last submitted word in draft.
        if (lastGuess && draft === lastGuess) {
          draft = '';
        } else {
          return reject(state, 'full');
        }
      }
      return {
        state: { ...state, draft: `${draft}${letter}` },
        valid: true,
        solved: false,
      };
    }
    case 'backspace': {
      if (state.draft.length === 0) return reject(state, 'short');
      return {
        state: { ...state, draft: state.draft.slice(0, -1) },
        valid: true,
        solved: false,
      };
    }
    case 'submit': {
      const { puzzle, draft } = state;
      if (draft.length !== puzzle.wordLength) return reject(state, 'short');
      if (!isValidGuess(draft)) return reject(state, 'unknown');
      if (findRevealedViolation(draft, puzzle.revealed)) {
        return reject(state, 'hard');
      }
      if (state.hardMode && violatesHardMode(draft, state.guesses, state.boards)) {
        return reject(state, 'hard');
      }

      const guesses = [...state.guesses, draft];
      const boards = state.boards.map((board, i) => {
        if (board.solved) return board;
        const answer = puzzle.answers[i]!;
        const marks = markGuess(draft, answer);
        const solved = marks.every((m) => m === 'correct');
        return { marks: [...board.marks, marks], solved };
      });

      const won = boards.every((b) => b.solved);
      const maxGuesses = effectiveMaxGuesses(state);
      const lost = !won && guesses.length >= maxGuesses;
      // Constraint sibling: one unused true fact per miss (including the losing guess).
      let revealedConstraintCount = state.revealedConstraintCount ?? 0;
      if (!won && puzzle.constraints && puzzle.constraints.length > 0) {
        revealedConstraintCount = Math.min(
          revealedConstraintCount + 1,
          puzzle.constraints.length,
        );
      }
      const next: GlyphPlayState = {
        ...state,
        draft: '',
        guesses,
        boards,
        status: won ? 'won' : lost ? 'lost' : 'playing',
        revealedConstraintCount,
      };
      return {
        state: next,
        valid: true,
        solved: won,
        failed: lost,
      };
    }
    case 'reset': {
      return {
        state: initPlay(state.puzzle),
        valid: true,
        solved: false,
        failed: false,
      };
    }
    default:
      return reject(state, 'locked');
  }
}
