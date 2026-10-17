/**
 * `@encore/game-summit/node`: offline content tooling. Imports the FULL
 * `@pkmn/sim` (learnsets and all), so it is for Node scripts and tests only.
 * The browser-safe API is `@encore/game-summit`.
 */
export * from '../compiler/index.js';
export { createSimContentDex, toPokemonSet } from './sim-dex.js';
export {
  runContentCompiler,
  readContentSources,
  readFrozen,
  generatedIndex,
} from './run-content.js';
export type { RunContentOptions, RunContentResult } from './run-content.js';
export {
  collectSpriteNeeds,
  contentArtifacts,
  fetchWithRetry,
  imageInfo,
  itemCandidates,
  manifestBody,
  runtimeManifestBody,
  planAssetRequests,
  pokemonCandidates,
  syncSprites,
  trainerCandidates,
  OPTIONAL_STYLES,
  POKEAPI_FRLG,
  POKEAPI_ITEMS,
  SHOWDOWN_SPRITES,
} from './assets.js';
export type {
  AssetRequest,
  Candidate,
  FetchLike,
  SpriteNeeds,
  SyncSpritesOptions,
  SyncSpritesResult,
} from './assets.js';
export { runFuzz, mergeReports, emptyReport } from './fuzz.js';
export { buildAdminLegalityData, buildLegalityData } from './legality.js';
export {
  BALANCE_BOTS,
  DEFAULT_GATE,
  TIER_GATES,
  addDays,
  balanceCsv,
  balanceGate,
  buildDailyIndex,
  runBalance,
  simulateDay,
} from './balance-sim.js';
export type {
  BalanceBot,
  BalanceGate,
  BalanceOptions,
  BalanceRow,
  GateResult,
} from './balance-sim.js';
export { balanceChartPng, encodePng } from './png-chart.js';
export { decodeDailyIndex, encodeDailyIndex } from '../daily-index.js';
export type { FuzzBot, FuzzFailure, FuzzOptions, FuzzReport } from './fuzz.js';
export { buildTrainerDrafts, extractSetText, runTrainerImport } from './import-trainers.js';
export type { TrainerDraft } from './import-trainers.js';
