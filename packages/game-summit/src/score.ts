import type { SummitPlayState } from './types.js';
import { battlePuzzle } from './draft.js';
import { MAX_JOURNAL_ACTIONS, TURN_CAP } from './types.js';

/** Formula version stored with every result (`score_v`). */
export const SCORE_VERSION = 1;

/**
 * Fields the server scores from (it never trusts a client score). `turns` is
 * the final Showdown turn number; `hpPermille` is the average remaining HP
 * across the player's whole team, 0-1000 (fainted counts as 0).
 */
export interface BattleResult {
  outcome: 'won' | 'lost' | 'draw';
  forfeited: boolean;
  left: number;
  hpPermille: number;
  turns: number;
  redKos: number;
  /** Journal actions submitted with the result. */
  journalLength?: number;
  /** Coach (v1.2) was used. */
  coachUsed?: boolean;
}

export interface ScoreBreakdown {
  win: number;
  left: number;
  hp: number;
  pace: number;
  kos: number;
  coach: number;
}

export interface BattleScore {
  score: number;
  scoreV: typeof SCORE_VERSION;
  breakdown: ScoreBreakdown;
}

const isInt = (n: unknown, min: number, max: number) =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

/**
 * Section 10.1 bounds, shared with the API. Turn and journal rules: the
 * player makes one choice per turn (none on a forfeited turn) plus at most
 * one forced switch per fainted Pokémon (five before the last one falls).
 */
export function boundsCheck(result: BattleResult): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const { outcome, left, hpPermille, turns, redKos, journalLength } = result;
  if (!['won', 'lost', 'draw'].includes(outcome)) errors.push('outcome must be won, lost or draw');
  if (typeof result.forfeited !== 'boolean') errors.push('forfeited must be a boolean');
  if (!isInt(left, 0, 6)) errors.push('left must be 0-6');
  if (!isInt(hpPermille, 0, 1000)) errors.push('hpPermille must be 0-1000');
  if (!isInt(turns, 0, TURN_CAP + 1)) errors.push(`turns must be 0-${TURN_CAP + 1}`);
  if (!isInt(redKos, 0, 6)) errors.push('redKos must be 0-6');
  if (errors.length) return { ok: false, errors };

  if (outcome === 'won') {
    if (redKos !== 6) errors.push('a win needs redKos = 6');
    if (left < 1) errors.push('a win needs left >= 1');
    if (turns < 6) errors.push('a win needs turns >= 6');
    if (result.forfeited) errors.push('a win cannot be forfeited');
  }
  if (outcome === 'draw') {
    if (left !== 0 || redKos !== 6) errors.push('a draw needs left = 0 and redKos = 6');
    if (result.forfeited) errors.push('a draw cannot be forfeited');
  }
  if (outcome === 'lost' && !result.forfeited) {
    if (left !== 0) errors.push('a loss needs left = 0 (unless forfeited)');
    if (redKos > 5) errors.push('a loss cannot have six Red KOs (that is a draw)');
  }
  if (outcome === 'lost' && result.forfeited && redKos > 5) {
    errors.push('a forfeit cannot have six Red KOs');
  }
  if (left === 0 && hpPermille !== 0) errors.push('hpPermille must be 0 with nothing left');
  if (left > 0 && hpPermille === 0) errors.push('hpPermille must be above 0 with Pokémon left');
  if (hpPermille > Math.round((left * 1000) / 6))
    errors.push('hpPermille is above what left allows');
  if (journalLength !== undefined) {
    if (!isInt(journalLength, 0, MAX_JOURNAL_ACTIONS)) {
      errors.push(`journal must have 0-${MAX_JOURNAL_ACTIONS} actions`);
    } else if (journalLength < turns - 1 || journalLength > turns + 5) {
      errors.push('journal length is inconsistent with turns');
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

/**
 * Battle Score v1 (section 10.1), 0-1000. A win: 500 + 50 per Pokémon left +
 * average HP x 1.5 (up to 150) + pace (50 at 6 turns or fewer, -2 per extra
 * turn). Losses, draws and forfeits: 40 per Red KO, max 200. Coach: -25.
 * Throws on results that fail `boundsCheck`.
 */
export function battleScore(result: BattleResult): BattleScore {
  const check = boundsCheck(result);
  if (!check.ok) throw new RangeError(`Invalid battle result: ${check.errors.join('; ')}`);
  const breakdown: ScoreBreakdown = { win: 0, left: 0, hp: 0, pace: 0, kos: 0, coach: 0 };
  if (result.outcome === 'won') {
    breakdown.win = 500;
    breakdown.left = Math.min(300, 50 * result.left);
    breakdown.hp = Math.min(150, Math.round((result.hpPermille * 3) / 20));
    breakdown.pace = Math.max(0, 50 - 2 * Math.max(0, result.turns - 6));
  } else {
    breakdown.kos = Math.min(200, 40 * result.redKos);
  }
  if (result.coachUsed) breakdown.coach = -25;
  const total = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
  return { score: Math.max(0, total), scoreV: SCORE_VERSION, breakdown };
}

/** Result fields from a finished play; null while playing or when voided. */
export function resultFromState(state: SummitPlayState): BattleResult | null {
  if (state.phase !== 'over' || state.outcome === null || state.outcome === 'void') return null;
  const last = state.turns[state.turns.length - 1];
  const team = battlePuzzle(state).teamSetIds.length;
  const mine = last?.snapshot.p ?? [];
  const theirs = last?.snapshot.r ?? [];
  const alive = mine.filter((m) => !m.fainted);
  const hpShare = mine.reduce((sum, m) => sum + (m.fainted ? 0 : m.hp / m.maxhp), 0);
  // Before the first turn record (forfeit straight away) the whole team is healthy.
  const left = last ? alive.length : team;
  return {
    outcome: state.outcome,
    forfeited: state.forfeited,
    left,
    hpPermille: last ? Math.round((hpShare * 1000) / team) : 1000,
    turns: last?.snapshot.turn ?? 0,
    redKos: theirs.filter((m) => m.fainted).length,
    journalLength: state.turns.length,
    ...(state.coached ? { coachUsed: true } : {}),
  };
}
