import type { GlyphMark, GlyphPlayState } from './types.js';

const SHARE_SQUARE: Record<GlyphMark, string> = {
  correct: '🟩',
  present: '🟨',
  absent: '⬛',
};

/**
 * Scaffold locks render as the letter itself so the share grid stays readable.
 * Display only: does not change answers or generator version.
 */
function shareCell(mark: GlyphMark, revealed: string | undefined): string {
  if (revealed) return revealed;
  return SHARE_SQUARE[mark];
}

export function glyphShareGrid(state: GlyphPlayState): string {
  const revealed = state.puzzle.revealed;
  const grid = state.boards
    .map((board) =>
      board.marks
        .map((row) => row.map((m, i) => shareCell(m, revealed?.[i] || undefined)).join(''))
        .join('\n'),
    )
    .join('\n\n');
  const summary = glyphMultiBoardShareLine(state);
  return summary ? `${grid}\n${summary}` : grid;
}

/** Multi-board only: board count and guess count on one line. */
export function glyphMultiBoardShareLine(state: GlyphPlayState): string | undefined {
  const boards = state.puzzle.boardCount;
  if (boards < 2) return undefined;
  const n = state.guesses.length;
  return `${boards} boards, ${n} ${n === 1 ? 'guess' : 'guesses'}`;
}

/**
 * Constraint sibling: share must never list unused (or any) constraint labels.
 * Grid + score only - remaining facts stay private to the run.
 */
export function glyphShareIncludesConstraints(state: GlyphPlayState): false {
  void state.guesses;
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
