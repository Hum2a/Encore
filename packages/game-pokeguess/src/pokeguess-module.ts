import type { GameModule } from '@encore/engine-core';
import type {
  PokeGuessPuzzle,
  PokeGuessPlayState,
  PokeGuessMove,
  PokeGuessSolution,
} from './types.js';
import { generate } from './generate.js';
import { init, applyMove as applyMoveImpl, isSolved, solve, setPuzzle } from './game-logic.js';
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
  difficulties: ['medium'], // Only one difficulty for now
  
  generate,
  
  init(puzzle) {
    setPuzzle(puzzle);
    return init(puzzle);
  },
  
  applyMove(state, move) {
    return applyMoveImpl(state, move);
  },
  
  isSolved,
  solve,
  
  // Uniqueness check (always true for daily puzzle - deterministic target)
  isUnique: () => true,
  
  // Difficulty grading (not applicable for this game type)
  gradeDifficulty: () => ({
    score: 50,
    band: 'medium' as const,
    trace: {
      forcedSteps: 0,
      backtrackDepth: 0,
      branchingFactor: 1,
    },
  }),
  
  // Hint system (no hints for guessing game)
  hint: () => null,
  
  // Encoding/decoding for persistence
  encode: (puzzle: PokeGuessPuzzle): string => {
    return JSON.stringify(puzzle);
  },
  
  decode: (encoded: string): PokeGuessPuzzle => {
    return JSON.parse(encoded) as PokeGuessPuzzle;
  },
};

export type { PokeGuessPuzzle, PokeGuessPlayState, PokeGuessMove, PokeGuessSolution };
