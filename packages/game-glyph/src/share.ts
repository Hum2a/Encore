import type { GlyphMark, GlyphPlayState } from './types.js';

const SHARE_SQUARE: Record<GlyphMark, string> = {
  correct: '🟩',
  present: '🟨',
  absent: '⬛',
};

export function glyphShareGrid(state: GlyphPlayState): string {
  return state.boards
    .map((board) => board.marks.map((row) => row.map((m) => SHARE_SQUARE[m]).join('')).join('\n'))
    .join('\n\n');
}

/**
 * Constraint sibling: share must never list unused (or any) constraint labels.
 * Grid + score only - remaining facts stay private to the run.
 */
export function glyphShareIncludesConstraints(_state: GlyphPlayState): false {
  return false;
}

export function glyphScoreLabel(state: GlyphPlayState): string {
  const used = state.guesses.length;
  const max = state.puzzle.maxGuesses;
  return state.status === 'won' ? `${used}/${max}` : `X/${max}`;
}

/**
 * 1-based board indices in the order each board became solved.
 * Loss: only boards solved before the loss; empty when none (omit the line).
 */
export function glyphSolveOrder(state: GlyphPlayState): number[] {
  if (state.puzzle.boardCount < 2) return [];
  return state.boards
    .map((board, i) => ({ board, index: i + 1 }))
    .filter(({ board }) => board.solved)
    .sort((a, b) => a.board.marks.length - b.board.marks.length)
    .map(({ index }) => index);
}

/** `solved 2-1-3`, or undefined for classic (1 board) / no boards solved yet. */
export function glyphSolveOrderLine(state: GlyphPlayState): string | undefined {
  const order = glyphSolveOrder(state);
  if (order.length === 0) return undefined;
  return `solved ${order.join('-')}`;
}
