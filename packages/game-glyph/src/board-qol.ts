import type { GlyphBoardState, GlyphMark, GlyphPlayState } from './types.js';

export interface BoardColdScore {
  /** Unique columns marked correct at least once. */
  readonly greens: number;
  /** Columns never marked correct or present. */
  readonly unknown: number;
}

/**
 * Progress snapshot for one board: locked greens plus still-unknown slots.
 * Used to pick the coldest unsolved board on multi-board presets.
 */
export function boardColdScore(board: GlyphBoardState, wordLength: number): BoardColdScore {
  const correct = new Set<number>();
  const known = new Set<number>();
  for (const row of board.marks) {
    for (let col = 0; col < row.length; col++) {
      const mark: GlyphMark | undefined = row[col];
      if (mark === 'correct') {
        correct.add(col);
        known.add(col);
      } else if (mark === 'present') {
        known.add(col);
      }
    }
  }
  const greens = correct.size;
  const unknown = Math.max(0, wordLength - known.size);
  return { greens, unknown };
}

/**
 * 0-based index of the coldest unsolved board (fewest greens, then most
 * unknown, then lowest index). `null` for classic single-board or when every
 * board is already solved.
 */
export function coldBoardIndex(state: GlyphPlayState): number | null {
  if (state.puzzle.boardCount < 2) return null;
  const { wordLength } = state.puzzle;
  let best: number | null = null;
  let bestScore: BoardColdScore | null = null;
  for (let i = 0; i < state.boards.length; i++) {
    const board = state.boards[i]!;
    if (board.solved) continue;
    const score = boardColdScore(board, wordLength);
    if (
      !bestScore ||
      score.greens < bestScore.greens ||
      (score.greens === bestScore.greens && score.unknown > bestScore.unknown)
    ) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Short result-sheet line naming the board that sealed a win or stayed open
 * on a loss. `undefined` for classic single-board or still-playing states.
 */
export function glyphKillerNarrative(state: GlyphPlayState): string | undefined {
  if (state.status === 'playing' || state.puzzle.boardCount < 2) return undefined;

  if (state.status === 'lost') {
    const cold = coldBoardIndex(state);
    if (cold == null) return undefined;
    return `Board ${cold + 1} was still open`;
  }

  // Win: board that took the most guesses (slowest / last unsolved).
  let killer = 0;
  let maxMarks = -1;
  for (let i = 0; i < state.boards.length; i++) {
    const len = state.boards[i]!.marks.length;
    if (len >= maxMarks) {
      maxMarks = len;
      killer = i;
    }
  }
  return `Board ${killer + 1} took the longest`;
}
