import type { GameModule } from '@encore/engine-core';
import type {
  PokeGuessPuzzle,
  PokeGuessPlayState,
  PokeGuessMove,
  PokeGuessSolution,
} from './types.js';
import { generate } from './generate.js';
import { init, applyMove, isSolved, solve } from './game-logic.js';
import { GENERATOR_VERSION } from './data.js';

/**
 * PokéGuess game module following Encore's GameModule pattern
 */
export const pokeguessGameModule: GameModule<
  PokeGuessPuzzle,
  PokeGuessSolution,
  PokeGuessMove,
  PokeGuessPlayState
> = {
  id: 'pokeguess',
  displayName: 'Guess that Pokémon',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['medium'],

  generate,

  init,

  applyMove,

  isSolved,
  solve,

  isUnique: () => true,

  gradeDifficulty: () => ({
    score: 50,
    band: 'medium' as const,
    trace: {
      forcedSteps: 0,
      backtrackDepth: 0,
      branchingFactor: 1,
    },
  }),

  hint: () => null,

  encode: (puzzle: PokeGuessPuzzle): string => {
    return JSON.stringify(puzzle);
  },

  decode: (encoded: string): PokeGuessPuzzle => {
    return JSON.parse(encoded) as PokeGuessPuzzle;
  },
};

export type { PokeGuessPuzzle, PokeGuessPlayState, PokeGuessMove, PokeGuessSolution };
