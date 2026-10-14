import type { Action, TurnRecord } from '@encore/battle-engine';
import { TURN_CAP } from './types.js';

const isInt = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

/** A player battle action as stored in journals (forfeit is a separate move). */
export function isBattleAction(action: unknown): action is Action {
  if (!action || typeof action !== 'object') return false;
  const { type, idx } = action as { type?: unknown; idx?: unknown };
  return (type === 'move' && isInt(idx, 0, 3)) || (type === 'switch' && isInt(idx, 0, 5));
}

function isSide(side: unknown): boolean {
  return (
    Array.isArray(side) &&
    side.length >= 1 &&
    side.length <= 6 &&
    side.every(
      (mon) =>
        mon &&
        typeof mon === 'object' &&
        isInt((mon as { maxhp?: unknown }).maxhp, 1, 10_000) &&
        isInt((mon as { hp?: unknown }).hp, 0, (mon as { maxhp: number }).maxhp) &&
        typeof (mon as { fainted?: unknown }).fainted === 'boolean',
    )
  );
}

/**
 * Structural check of a worker-produced record before the reducer appends it.
 * The worker is the authority on battle rules; this only guards shape, order
 * and the fields scoring reads.
 */
export function recordProblem(record: unknown, previous?: TurnRecord): string | null {
  if (!record || typeof record !== 'object') return 'record is not an object';
  const r = record as Partial<TurnRecord>;
  if (!isBattleAction(r.action)) return 'bad action';
  if (!isInt(r.logHash, 0, Number.MAX_SAFE_INTEGER)) return 'bad log hash';
  if (
    r.outcome !== 'playing' &&
    r.outcome !== 'won' &&
    r.outcome !== 'lost' &&
    r.outcome !== 'tie'
  ) {
    return 'bad outcome';
  }
  const snapshot = r.snapshot;
  if (!snapshot || typeof snapshot !== 'object') return 'missing snapshot';
  if (!isInt(snapshot.turn, 0, TURN_CAP + 1)) return 'bad turn number';
  if (!isSide(snapshot.p) || !isSide(snapshot.r)) return 'bad snapshot sides';
  if (snapshot.outcome !== r.outcome) return 'snapshot outcome does not match';
  if (previous && snapshot.turn < previous.snapshot.turn) return 'turn number went backwards';
  return null;
}
