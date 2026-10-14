/** Browser-safe barrel: importing this does not import @pkmn/sim. */
export * from './types.js';
export * from './rpc.js';
export { ENGINE_VERSION, RPC_VERSION } from './version.js';
export { BattleError } from './errors.js';
export { BattleClient, createBattleClient } from './client.js';
export type { WorkerTransport } from './client.js';
export { showdownSeedFrom, aiSeedFrom, battleSeeds } from './seed.js';
export { buildFormat, runtimeOptions } from './format.js';
export { protocolLines, parseProtocol } from './protocol.js';
export type { ProtocolAudience, ProtocolEvent } from './protocol.js';
export { logHash } from './hash.js';
export { analyzeBattle } from './analysis.js';
export type {
  BattleReport,
  LuckStat,
  MonReport,
  MoveData,
  ReportInput,
  SideLuck,
} from './analysis.js';
export { getAi, registerAi, expectedDamage } from './ai/index.js';
export type { AiContext, AiMon, AiMoveInfo, AiProfile, AiView, ScoredMove } from './ai/registry.js';
