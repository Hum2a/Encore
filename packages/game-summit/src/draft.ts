import type { SummitPlayState, SummitPuzzle } from './types.js';

/** Problem with a draft pick for a state, or null. */
export function draftProblem(
  state: Pick<SummitPlayState, 'puzzle' | 'draftPick'>,
  picks: readonly number[],
): string | null {
  if (!state.draftPick) return 'not a draft';
  if (!Array.isArray(picks) || picks.length !== state.draftPick) return 'wrong number of picks';
  const offer = state.puzzle.teamSetIds.length;
  if (!picks.every((i) => Number.isInteger(i) && i >= 0 && i < offer)) return 'pick out of range';
  if (new Set(picks).size !== picks.length) return 'duplicate pick';
  return null;
}

/**
 * The puzzle the battle is fought with: on draft days, the kept sets in team
 * order; otherwise the puzzle itself. Battle setup, context, reports and
 * replays all take this.
 */
export function battlePuzzle(state: Pick<SummitPlayState, 'puzzle' | 'drafted'>): SummitPuzzle {
  if (!state.drafted) return state.puzzle;
  return {
    ...state.puzzle,
    teamSetIds: state.drafted.map((i) => state.puzzle.teamSetIds[i]!),
    defaultLead: 0,
  };
}
