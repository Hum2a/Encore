export type {
  AtlasCountry,
  AtlasMove,
  AtlasPlayState,
  AtlasPuzzle,
  AtlasScope,
  AtlasSolution,
  GuessFeedback,
} from './types.js';
export {
  ATLAS_SCOPE,
  CATALOGUE_VERSION,
  GENERATOR_VERSION,
} from './types.js';
export {
  ANSWER_POOL,
  COUNTRIES,
  getCountry,
  hasCountry,
  normalizeCountryQuery,
  resolveCountryQuery,
  searchCountries,
} from './countries.js';
export { distanceKm, proximity01 } from './distance.js';
export {
  atlasScoreLabel,
  atlasShareGrid,
  atlasShareText,
  guessToShareEmoji,
} from './share.js';
export {
  applyMove,
  atlasGameModule,
  decode,
  encode,
  initPlay,
  nextHint,
  validatePuzzle,
  validateSavedPlay,
} from './atlas-game-module.js';
