import type { Difficulty } from '@encore/engine-core';

export const GENERATOR_VERSION = 1;
export const CONTENT_VERSION = 1;
export const MAX_GUESSES = 20;
// A recorded factual clue, never a node or a genealogical grouping.
export const ISOLATE_HINT = '__isolate__';
export type LanguageKind = 'language';
export interface ParlanceNode {
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly kind: LanguageKind | 'group';
  readonly difficulty?: Difficulty;
  readonly aliases: readonly string[];
  readonly url?: string;
  readonly iso?: string;
  readonly isolate?: boolean;
  readonly sourceName?: string;
}
export interface Language extends ParlanceNode {
  readonly iso: string;
  readonly isolate: boolean;
  readonly sourceName: string;
  readonly kind: LanguageKind;
  readonly difficulty: Difficulty;
  readonly url: string;
  readonly lineage: readonly string[];
}
export interface ParlancePuzzle {
  readonly version: number;
  readonly contentVersion: number;
  readonly targetId: string;
  readonly difficulty: Difficulty;
  readonly maxGuesses: number;
}
export interface ParlanceSolution {
  readonly languageId: string;
}
export type ParlanceMove =
  | { readonly type: 'guess'; readonly languageId: string }
  | { readonly type: 'hint' }
  | { readonly type: 'give-up' }
  | { readonly type: 'reset' };
export interface ParlanceFeedback {
  readonly languageId: string;
  readonly sharedNodeId: string;
  readonly correct: boolean;
}
export interface ParlancePlayState {
  readonly puzzle: ParlancePuzzle;
  readonly guesses: readonly ParlanceFeedback[];
  readonly hints: readonly string[];
  readonly status: 'playing' | 'won' | 'lost';
  readonly gaveUp: boolean;
}
export interface VisibleParlanceNode extends ParlanceNode {
  readonly shared: boolean;
  readonly guessed: boolean;
}
