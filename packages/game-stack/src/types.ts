import type { Difficulty } from '@encore/engine-core';

export const GENERATOR_VERSION = 1;
export const CONTENT_VERSION = 1;
export const MAX_GUESSES = 20;
export type TechnologyKind = 'language' | 'framework' | 'library' | 'runtime' | 'compiler' | 'tool';
export interface StackNode {
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly kind: TechnologyKind | 'group';
  readonly difficulty?: Difficulty;
  readonly aliases: readonly string[];
  readonly url?: string;
}
export interface Technology extends StackNode {
  readonly kind: TechnologyKind;
  readonly difficulty: Difficulty;
  readonly url: string;
  readonly lineage: readonly string[];
}
export interface StackPuzzle {
  readonly version: number;
  readonly contentVersion: number;
  readonly targetId: string;
  readonly difficulty: Difficulty;
  readonly maxGuesses: number;
}
export interface StackSolution {
  readonly technologyId: string;
}
export type StackMove =
  | { readonly type: 'guess'; readonly technologyId: string }
  | { readonly type: 'hint' }
  | { readonly type: 'give-up' }
  | { readonly type: 'reset' };
export interface StackFeedback {
  readonly technologyId: string;
  readonly sharedNodeId: string;
  readonly correct: boolean;
}
export interface StackPlayState {
  readonly puzzle: StackPuzzle;
  readonly guesses: readonly StackFeedback[];
  readonly hints: readonly string[];
  readonly status: 'playing' | 'won' | 'lost';
  readonly gaveUp: boolean;
}
export interface VisibleStackNode extends StackNode {
  readonly shared: boolean;
  readonly guessed: boolean;
}
