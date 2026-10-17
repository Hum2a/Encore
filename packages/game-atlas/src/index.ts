export type {
  AtlasContinentGame,
  AtlasContinentScope,
  AtlasCountry,
  AtlasMove,
  AtlasPlayState,
  AtlasPuzzle,
  AtlasScope,
  AtlasSolution,
  GuessFeedback,
} from './types.js';
export {
  ATLAS_CONTINENT_GAMES,
  ATLAS_GAME_IDS,
  ATLAS_SCOPE,
  CATALOGUE_VERSION,
  GENERATOR_VERSION,
  atlasDisplayName,
  continentForScope,
  isAtlasGameId,
} from './types.js';
export {
  ANSWER_POOL,
  COUNTRIES,
  answerPoolForScope,
  countryInScope,
  getCountry,
  hasCountry,
  normalizeCountryQuery,
  resolveCountryQuery,
  searchCountries,
} from './countries.js';
export { distanceKm, proximity01 } from './distance.js';
export { atlasScoreLabel, atlasShareGrid, atlasShareText, guessToShareEmoji } from './share.js';
export {
  ATLAS_MODULES,
  applyMove,
  atlasGameModule,
  createAtlasModule,
  decode,
  encode,
  initPlay,
  nextHint,
  validatePuzzle,
  validateSavedPlay,
} from './atlas-game-module.js';
