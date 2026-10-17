import type { Difficulty } from '@encore/engine-core';

export const GENERATOR_VERSION = 1;
export const CATALOGUE_VERSION = 1;
export const ATLAS_SCOPE = 'world-countries' as const;

/** Continent games. Order is the Geography card order. */
export const ATLAS_CONTINENT_GAMES = [
  { id: 'atlas-europe', scope: 'europe', continent: 'Europe', displayName: 'Europe' },
  { id: 'atlas-africa', scope: 'africa', continent: 'Africa', displayName: 'Africa' },
  { id: 'atlas-asia', scope: 'asia', continent: 'Asia', displayName: 'Asia' },
  {
    id: 'atlas-north-america',
    scope: 'north-america',
    continent: 'North America',
    displayName: 'North America',
  },
  {
    id: 'atlas-south-america',
    scope: 'south-america',
    continent: 'South America',
    displayName: 'South America',
  },
  { id: 'atlas-oceania', scope: 'oceania', continent: 'Oceania', displayName: 'Oceania' },
] as const;

export type AtlasContinentGame = (typeof ATLAS_CONTINENT_GAMES)[number];
export type AtlasContinentScope = AtlasContinentGame['scope'];
export type AtlasScope = typeof ATLAS_SCOPE | AtlasContinentScope;

export const ATLAS_GAME_IDS = ['atlas', ...ATLAS_CONTINENT_GAMES.map((game) => game.id)] as const;

export function isAtlasGameId(gameId: string): gameId is (typeof ATLAS_GAME_IDS)[number] {
  return (ATLAS_GAME_IDS as readonly string[]).includes(gameId);
}

export function atlasDisplayName(gameId: string): string {
  if (gameId === 'atlas') return 'Atlas';
  return ATLAS_CONTINENT_GAMES.find((game) => game.id === gameId)?.displayName ?? 'Atlas';
}

/** Continent label for a scoped game, or null for the world pool. */
export function continentForScope(scope: AtlasScope): string | null {
  if (scope === ATLAS_SCOPE) return null;
  return ATLAS_CONTINENT_GAMES.find((game) => game.scope === scope)?.continent ?? null;
}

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
