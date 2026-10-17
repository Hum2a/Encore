import type { Difficulty } from '@encore/engine-core';

export const GENERATOR_VERSION = 1;
export const CATALOGUE_VERSION = 1;
export const ATLAS_SCOPE = 'world-countries' as const;
export type AtlasScope = typeof ATLAS_SCOPE;

export interface AtlasCountry {
  readonly id: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly continent: string;
  readonly centroid: readonly [number, number];
  readonly answerEligible: boolean;
  readonly territoryOf: string | null;
}

export interface AtlasPuzzle {
  readonly version: number;
  readonly catalogueVersion: number;
  readonly targetId: string;
  readonly difficulty: Difficulty;
  readonly scope: AtlasScope;
}

export interface AtlasSolution {
  readonly countryId: string;
}

export type AtlasMove =
  | { readonly type: 'guess'; readonly countryId: string }
  | { readonly type: 'hint' }
  | { readonly type: 'give-up' }
  | { readonly type: 'reset' };

export interface GuessFeedback {
  readonly countryId: string;
  readonly distanceKm: number;
  readonly proximity01: number;
  readonly correct: boolean;
}

export interface AtlasPlayState {
  readonly puzzle: AtlasPuzzle;
  readonly guesses: readonly GuessFeedback[];
  readonly hints: readonly string[];
  readonly status: 'playing' | 'won' | 'lost';
  readonly gaveUp: boolean;
}
