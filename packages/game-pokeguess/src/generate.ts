import { makeRng } from '@encore/engine-core';
import type { PokeGuessPuzzle, PokeGuessSolution } from './types.js';
import { getBaseSpecies, GENERATOR_VERSION } from './data.js';

export interface GenerateOptions {
  seed: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

/**
 * Generate a deterministic daily Pokémon puzzle.
 * Same seed always produces the same target Pokémon.
 */
export function generate(options: GenerateOptions): {
  puzzle: PokeGuessPuzzle;
  solution: PokeGuessSolution;
} {
  const rng = makeRng(options.seed);
  const baseSpecies = getBaseSpecies();
  
  // Select a random species from the list
  const targetIndex = rng.int(0, baseSpecies.length - 1);
  const target = baseSpecies[targetIndex]!;
  
  const puzzle: PokeGuessPuzzle = {
    targetSpeciesId: target.id,
    seed: options.seed,
    generatorVersion: GENERATOR_VERSION,
  };
  
  const solution: PokeGuessSolution = {
    targetSpeciesId: target.id,
  };
  
  return { puzzle, solution };
}
