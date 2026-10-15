/** What the home "Today" tile shows for a game's daily save. */
export type DailyStatus = 'open' | 'in-progress' | 'cleared' | 'played';

/** Daily saves use the game's default difficulty: Summit is `medium`, the rest `easy`. */
export function dailyDifficulty(gameId: string): 'easy' | 'medium' {
  return gameId === 'summit' || gameId.startsWith('summit-') ? 'medium' : 'easy';
}

/**
 * Today's status from the saved play state. Summit's daily is a single
 * official attempt, so any finished battle (won, lost, drawn or voided) is
 * done for the day: `cleared` for a win, `played` otherwise.
 */
export function dailyStatus(
  gameId: string,
  playState: unknown,
  mod: { isSolved(state: unknown): boolean },
): DailyStatus {
  if (!playState) return 'open';
  if (mod.isSolved(playState)) return 'cleared';
  if (dailyDifficulty(gameId) === 'medium') {
    const phase = (playState as { phase?: string }).phase;
    if (phase === 'over') return 'played';
    if (phase === 'battle') return 'in-progress';
    return 'open';
  }
  return 'open';
}

export const DAILY_STATUS_LABEL: Record<DailyStatus, { badge: string; word: string }> = {
  open: { badge: 'Open', word: 'open' },
  'in-progress': { badge: 'In progress', word: 'in progress' },
  cleared: { badge: 'Cleared', word: 'cleared' },
  played: { badge: 'Played', word: 'played' },
};
