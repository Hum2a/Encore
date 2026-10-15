/**
 * Browser-safe Summit content layer: typed registries, schedule resolver,
 * team strategies and frozen content loaders. Never imports `@pkmn/sim`;
 * offline tooling lives in `@encore/game-summit/node`.
 */
export * from './registry/index.js';
export { toId, toSlug } from './ids.js';
export * from './sprites.js';
export * from './sprites-schema.js';
export * from './credits.js';
export * from './types.js';
export * from './balance.js';
export { typeEffectiveness, attackingTypes } from './type-chart.js';
export * from './generate.js';
export * from './battle-setup.js';
export * from './encode.js';
export * from './tier.js';
export * from './gauntlet.js';
export * from './resimulate.js';
export * from './dex.js';
export { recordProblem, isBattleAction } from './records.js';
export * from './summit-module.js';
export * from './journal.js';
export * from './score.js';
export * from './share.js';
export * from './stats.js';
export * from './platform.js';
export * from './verify.js';
export * from './replay-link.js';
export * from './hall-of-fame.js';
export * from './sandbox.js';
export * from './draft.js';
export * from './coach.js';
export * from './badges.js';
export * from './shiny.js';
export * from './text/index.js';
export {
  STAT_IDS,
  NATURES,
  calcStats,
  baseStatTotal,
  fillStats,
  statLabel,
  statStageMultiplier,
  type StatId,
  type StatTable,
} from './stat-calc.js';
