import { battlePuzzle } from './draft.js';
import { encodeSummit } from './encode.js';
import { battleScore, resultFromState } from './score.js';
import type { SummitPlayState } from './types.js';

/** One winning team in the personal Hall of Fame (S11). Plain data for storage. */
export interface HallOfFameEntry {
  /** Puzzle plus final log hash: the same win is never listed twice. */
  id: string;
  /** `daily`, `archive` or `practice`. */
  mode: string;
  /** Battle date, or null for practice. */
  day: string | null;
  challengeId: string;
  contentVersion: number;
  teamSetIds: string[];
  lead: number;
  turns: number;
  left: number;
  score: number;
  /** ISO time the win was recorded (or found in play history). */
  wonAt: string;
}

/** A Hall of Fame entry for a won (not voided, not forfeited) battle, else null. */
export function hallOfFameEntry(
  state: SummitPlayState,
  meta: { mode: string; day: string | null; wonAt: string },
): HallOfFameEntry | null {
  if (state.phase !== 'over' || state.outcome !== 'won' || state.forfeited) return null;
  const last = state.turns[state.turns.length - 1];
  const result = resultFromState(state);
  if (!last || !result) return null;
  return {
    id: `${encodeSummit(state.puzzle)}#${last.logHash.toString(36)}`,
    mode: meta.mode,
    day: meta.day,
    challengeId: state.puzzle.challengeId,
    contentVersion: state.puzzle.contentVersion,
    teamSetIds: [...battlePuzzle(state).teamSetIds],
    lead: state.lead,
    turns: result.turns,
    left: result.left,
    score: battleScore(result).score,
    wonAt: meta.wonAt,
  };
}
