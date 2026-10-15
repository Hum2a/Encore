import type { SummitPlayState } from './types.js';
import { battlePuzzle } from './draft.js';
import { MAX_JOURNAL_ACTIONS, TURN_CAP } from './types.js';

/** Formula version stored with every result (`score_v`). */
export const SCORE_VERSION = 1;
/** Gauntlet formula (v2): pace and KOs scale with the number of battles. */
export const GAUNTLET_SCORE_VERSION = 2;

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
  /**
   * Gauntlets (v2): battles in total, trainer Pokémon across them, and
   * battles won before this result. `turns`, `redKos` and the journal
   * length are totals over every battle; `left`/`hpPermille` are at the end.
   */
  gauntlet?: { battles: number; foes: number; cleared: number };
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
  scoreV: typeof SCORE_VERSION | typeof GAUNTLET_SCORE_VERSION;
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
  const g = result.gauntlet;
  const battles = g?.battles ?? 1;
  // All foes: six for a single battle (Red's KOs), every trainer's team in a gauntlet.
  const foes = g?.foes ?? 6;
  if (g) {
    if (!isInt(g.battles, 2, 7)) errors.push('gauntlet battles must be 2-7');
    if (!isInt(g.foes, g.battles, 42)) errors.push('gauntlet foes out of range');
    if (!isInt(g.cleared, 0, g.battles - 1)) errors.push('gauntlet cleared out of range');
    if (errors.length) return { ok: false, errors };
  }
  if (!['won', 'lost', 'draw'].includes(outcome)) errors.push('outcome must be won, lost or draw');
  if (typeof result.forfeited !== 'boolean') errors.push('forfeited must be a boolean');
  if (!isInt(left, 0, 6)) errors.push('left must be 0-6');
  if (!isInt(hpPermille, 0, 1000)) errors.push('hpPermille must be 0-1000');
  const maxTurns = battles * (TURN_CAP + 1);
  if (!isInt(turns, 0, maxTurns)) errors.push(`turns must be 0-${maxTurns}`);
  if (!isInt(redKos, 0, foes)) errors.push(`redKos must be 0-${foes}`);
  if (errors.length) return { ok: false, errors };

  if (outcome === 'won') {
    if (redKos !== foes) errors.push(`a win needs redKos = ${foes}`);
    if (left < 1) errors.push('a win needs left >= 1');
    if (turns < 6 * battles) errors.push(`a win needs turns >= ${6 * battles}`);
    if (result.forfeited) errors.push('a win cannot be forfeited');
    if (g && g.cleared !== g.battles - 1) errors.push('a gauntlet win clears every battle');
  }
  if (outcome === 'draw') {
    if (left !== 0 || redKos !== foes) errors.push(`a draw needs left = 0 and redKos = ${foes}`);
    if (result.forfeited) errors.push('a draw cannot be forfeited');
  }
  if (outcome === 'lost' && !result.forfeited) {
    if (left !== 0) errors.push('a loss needs left = 0 (unless forfeited)');
    if (redKos >= foes) {
      errors.push(
        g
          ? 'a loss cannot knock out every foe (that is a draw)'
          : 'a loss cannot have six Red KOs (that is a draw)',
      );
    }
  }
  if (outcome === 'lost' && result.forfeited && redKos >= foes) {
    errors.push(g ? 'a forfeit cannot knock out every foe' : 'a forfeit cannot have six Red KOs');
  }
  if (left === 0 && hpPermille !== 0) errors.push('hpPermille must be 0 with nothing left');
  if (left > 0 && hpPermille === 0) errors.push('hpPermille must be above 0 with Pokémon left');
  if (hpPermille > Math.round((left * 1000) / 6))
    errors.push('hpPermille is above what left allows');
  if (journalLength !== undefined) {
    if (!isInt(journalLength, 0, MAX_JOURNAL_ACTIONS)) {
      errors.push(`journal must have 0-${MAX_JOURNAL_ACTIONS} actions`);
    } else if (journalLength < turns - battles || journalLength > turns + 5) {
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
  const g = result.gauntlet;
  const battles = g?.battles ?? 1;
  if (result.outcome === 'won') {
    breakdown.win = 500;
    breakdown.left = Math.min(300, 50 * result.left);
    breakdown.hp = Math.min(150, Math.round((result.hpPermille * 3) / 20));
    breakdown.pace = Math.max(0, 50 - 2 * Math.max(0, result.turns - 6 * battles));
  } else if (g) {
    // Gauntlet v2: up to 450 for the share of every trainer Pokémon knocked out.
    breakdown.kos = Math.min(450, Math.round((450 * result.redKos) / g.foes));
  } else {
    breakdown.kos = Math.min(200, 40 * result.redKos);
  }
  if (result.coachUsed) breakdown.coach = -25;
  const total = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
  return {
    score: Math.max(0, total),
    scoreV: g ? GAUNTLET_SCORE_VERSION : SCORE_VERSION,
    breakdown,
  };
}

/** Result fields from a finished play; null while playing or when voided. */
export function resultFromState(state: SummitPlayState): BattleResult | null {
  if (state.phase !== 'over' || state.outcome === null || state.outcome === 'void') return null;
  const cleared = state.cleared ?? [];
  // A gauntlet forfeited before a record in its current battle ends where the last one did.
  const last = state.turns.at(-1) ?? cleared.at(-1)?.turns.at(-1);
  const current = state.turns.at(-1);
  const team = battlePuzzle(state).teamSetIds.length;
  const mine = last?.snapshot.p ?? [];
  const theirs = current?.snapshot.r ?? [];
  const alive = mine.filter((m) => !m.fainted);
  const hpShare = mine.reduce((sum, m) => sum + (m.fainted ? 0 : m.hp / m.maxhp), 0);
  // Before the first turn record (forfeit straight away) the whole team is healthy.
  const left = last ? alive.length : team;
  const finalTurn = (turns: readonly { snapshot: { turn: number } }[]) =>
    turns.at(-1)?.snapshot.turn ?? 0;
  const clearedKos = cleared.reduce(
    (sum, b) => sum + (b.turns.at(-1)?.snapshot.r.filter((m) => m.fainted).length ?? 0),
    0,
  );
  return {
    outcome: state.outcome,
    forfeited: state.forfeited,
    left,
    hpPermille: last ? Math.round((hpShare * 1000) / team) : 1000,
    turns: cleared.reduce((sum, b) => sum + finalTurn(b.turns), 0) + finalTurn(state.turns),
    redKos: clearedKos + theirs.filter((m) => m.fainted).length,
    journalLength: cleared.reduce((sum, b) => sum + b.turns.length, 0) + state.turns.length,
    ...(state.coached ? { coachUsed: true } : {}),
    ...(state.gauntlet
      ? {
          gauntlet: {
            battles: state.gauntlet.battles,
            foes: state.gauntlet.foes,
            cleared: cleared.length,
          },
        }
      : {}),
  };
}
