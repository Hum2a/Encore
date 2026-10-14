import type { Difficulty } from '@encore/engine-core';
import type { LibraryWitness } from './library-types.js';

export const GENERATOR_VERSION = 1;
export const TAXONOMY_VERSION = 1;
export const MAX_GUESSES = 20;
export const RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'] as const;
export type TaxonRank = (typeof RANKS)[number];
export interface Taxon {
  readonly id: string;
  readonly name: string;
  readonly rank: TaxonRank;
  readonly parentId: string | null;
}
export interface Animal {
  readonly id: string;
  readonly name: string;
  readonly scientificName: string;
  readonly aliases: readonly string[];
  readonly difficulty: Difficulty;
  readonly lineage: readonly string[];
}
export interface KinshipPuzzle {
  readonly version: number;
  readonly taxonomyVersion: number;
  readonly targetId: string;
  readonly difficulty: Difficulty;
  readonly maxGuesses: number;
}
export interface KinshipSolution {
  readonly animalId: string;
}
export type KinshipMove =
  | { readonly type: 'guess'; readonly animalId: string; readonly witness?: LibraryWitness }
  | { readonly type: 'hint' }
  | { readonly type: 'give-up' }
  | { readonly type: 'reset' };
export interface GuessFeedback {
  readonly animalId: string;
  readonly sharedTaxonId: string;
  readonly correct: boolean;
  readonly witness?: LibraryWitness;
}
export interface KinshipPlayState {
  readonly puzzle: KinshipPuzzle;
  readonly guesses: readonly GuessFeedback[];
  readonly hints: readonly string[];
  readonly status: 'playing' | 'won' | 'lost';
  readonly gaveUp: boolean;
}
export interface VisibleTaxon extends Taxon {
  readonly shared: boolean;
  readonly guessed: boolean;
}
