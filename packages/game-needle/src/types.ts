/** Needle - pick the one category that fits the visible words. Own IP. */

export const GENERATOR_VERSION = 1;
export const MIN_DECODE_VERSION = 1;

export type NeedlePuzzle = {
  readonly version: number;
  readonly members: readonly string[];
  readonly choices: readonly string[];
};

export type NeedleSolution = {
  readonly index: number;
  readonly categoryId: string;
};

export type NeedleMove =
  | { readonly type: 'choose'; readonly index: number }
  | { readonly type: 'eliminate'; readonly index: number }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' };

export type NeedleSnapshot = {
  readonly eliminated: readonly number[];
  readonly picked: number | null;
};

export type NeedlePlayState = {
  readonly puzzle: NeedlePuzzle;
  readonly solutionIndex: number;
  readonly categoryId: string;
  readonly eliminated: readonly number[];
  readonly picked: number | null;
  readonly history: readonly NeedleSnapshot[];
};

export function shownCount(difficulty: string): number {
  if (difficulty === 'easy') return 5;
  if (difficulty === 'medium') return 4;
  return 3;
}

export function choiceCount(difficulty: string): number {
  if (difficulty === 'hard') return 5;
  return 4;
}
