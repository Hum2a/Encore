import type { BattleErrorCode } from './types.js';
export class BattleError extends Error {
  constructor(
    public readonly code: BattleErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BattleError';
  }
}
