export { pokeguessGameModule } from './pokeguess-module.js';
export {
  CANONICAL_DEX_COUNT,
  CANONICAL_DEX_FIRST,
  CANONICAL_DEX_LAST,
  GENERATOR_VERSION,
  getBaseSpecies,
  getSearchableSpecies,
  getSpeciesById,
  normalizeToBase,
} from './data.js';
export { getFeedback, init, applyMove, validatePuzzle, validateSavedPlay } from './game-logic.js';
export { pokeguessShareText, shareContainsSpeciesName } from './share.js';
export type {
  PokeGuessPuzzle,
  PokeGuessPlayState,
  PokeGuessMove,
  PokeGuessSolution,
  GuessFeedback,
} from './types.js';
