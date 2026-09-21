/** Rung - one-letter word ladder between two shown words. Own IP. */

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;
export const WORD_LENGTH = 4;

export type RungPuzzle = {
  readonly version: number;
  readonly start: string;
  readonly end: string;
  /** Words in the chain, including both ends. */
  readonly length: number;
};

export type RungSolution = {
  readonly words: readonly string[];
};

export type RungMove =
  | { readonly type: 'select'; readonly index: number }
  | { readonly type: 'setWord'; readonly index: number; readonly word: string }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type RungSnapshot = {
  readonly words: readonly string[];
  readonly selected: number;
};

export type RungPlayState = {
  readonly puzzle: RungPuzzle;
  readonly solution: readonly string[];
  readonly words: readonly string[];
  readonly selected: number;
  readonly history: readonly RungSnapshot[];
};

export function lengthForDifficulty(difficulty: string): number {
  if (difficulty === 'easy') return 3;
  if (difficulty === 'medium') return 4;
  return 5;
}
