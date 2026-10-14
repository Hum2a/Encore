import { aiSeedFrom, showdownSeedFrom } from '@encore/battle-engine';
import { makeRng } from '@encore/engine-core';
import { toJournal } from './journal.js';
import { resultFromState } from './score.js';
import type { BattleSubmission } from './verify.js';
import type { SummitPlayState, SummitPuzzle } from './types.js';

/**
 * "Practice today's six": the same team and content as a daily puzzle, with
 * fresh battle and AI seeds so practice never replays the official battle.
 * `seed` is already game-scoped (`practiceSeed(game, `${date}:${token}`)`).
 */
export function practiceToday(puzzle: SummitPuzzle, seed: string): SummitPuzzle {
  const rng = makeRng(seed);
  return {
    ...puzzle,
    battleSeed: showdownSeedFrom(rng.fork('battle')),
    aiSeed: aiSeedFrom(rng.fork('ai')),
  };
}

/**
 * Progress score for account sync (higher wins on the server): a finished
 * attempt beats any unfinished one, a started battle beats a lead pick, and a
 * longer journal beats its prefix. Divergent journals are resolved client-side
 * with `mergeJournals`.
 */
export function summitProgressScore(state: SummitPlayState): number {
  return (
    (state.outcome !== null ? 1_000_000 : 0) +
    (state.phase !== 'lead' ? 1_000 : 0) +
    state.turns.length
  );
}

/** Voluntary and forced switches the player made. */
export function switchCount(state: SummitPlayState): number {
  return state.turns.filter((turn) => turn.action.type === 'switch').length;
}

/** Switches the player chose (not the forced switch after a faint). */
export function voluntarySwitchCount(state: SummitPlayState): number {
  return state.turns.filter(
    (turn, i) => turn.action.type === 'switch' && !state.turns[i - 1]?.snapshot.needSwitch,
  ).length;
}

/**
 * The battle sent with a finished play (`battle` on POST /v1/plays): the
 * journal plus the result fields the server bounds-checks before computing
 * the score itself (`verifyBattleSubmission`). It never carries a score.
 */
export type SummitBattlePayload = BattleSubmission & {
  switches: number;
  voluntarySwitches: number;
};

/** The battle payload for a finished play (null while playing or voided). */
export function battlePayload(state: SummitPlayState): SummitBattlePayload | null {
  const result = resultFromState(state);
  if (!result) return null;
  return {
    journal: toJournal(state),
    outcome: result.outcome,
    left: result.left,
    hpPermille: result.hpPermille,
    turns: result.turns,
    redKos: result.redKos,
    forfeited: result.forfeited,
    switches: switchCount(state),
    voluntarySwitches: voluntarySwitchCount(state),
    engineVersion: state.puzzle.engineVersion,
    contentVersion: state.puzzle.contentVersion,
  };
}
