import type { BattleReport } from './analysis.js';
import type { Action, BattleErrorCode, BattleSetup, Resolution } from './types.js';
export type WorkerRequest = { id: number; v: 1 } & (
  | { type: 'init'; setup: BattleSetup }
  | { type: 'choose'; action: Action }
  | { type: 'replay'; actions: Action[]; expectedHashes?: number[] }
  /** Battle report for a journal (independent of the current battle). */
  | { type: 'report'; setup: BattleSetup; actions: Action[] }
  | { type: 'dispose' }
);
export type WorkerResponse =
  | { id: number; v: 1; ok: true; result: Resolution | BattleReport | null }
  | { id: number; v: 1; ok: false; error: { code: BattleErrorCode; message: string } };
