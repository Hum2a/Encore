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

export function glyphScoreLabel(state: GlyphPlayState): string {
  const used = state.guesses.length;
  const max = state.puzzle.maxGuesses;
  return state.status === 'won' ? `${used}/${max}` : `X/${max}`;
}
