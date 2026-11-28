/** What the home "Today" tile shows for a game's daily save. */
export type DailyStatus = 'open' | 'in-progress' | 'cleared' | 'played';

const isSummit = (gameId: string) => gameId === 'summit' || gameId.startsWith('summit-');

/**
 * The difficulty whose daily save the home tile reads: Summit uses the
 * player's remembered tier (`medium` unless they picked another), PokéGuess
 * `medium`, the rest `easy`.
 */
export function dailyDifficulty(
  gameId: string,
  summitTier: 'easy' | 'medium' | 'hard' = 'medium',
): 'easy' | 'medium' | 'hard' {
  if (gameId === 'pokeguess') return 'medium';
  return isSummit(gameId) ? summitTier : 'easy';
}

/**
 * Today's status from the saved play state. Summit's daily is a single
 * official attempt, so any finished battle (won, lost, drawn or voided) is
 * done for the day: `cleared` for a win, `played` otherwise.
 */
export function dailyStatus(
  gameId: string,
  playState: unknown,
  mod?: { isSolved(state: unknown): boolean },
): DailyStatus {
  if (!playState) return 'open';
  if (isSummit(gameId)) {
    const { phase, outcome } = playState as { phase?: string; outcome?: string };
    if (outcome === 'won') return 'cleared';
    if (phase === 'over') return 'played';
    if (phase === 'battle') return 'in-progress';
    return 'open';
  }
  if (gameId === 'pokeguess') {
    const s = playState as { guesses?: unknown; won?: boolean };
    if (s.won === true) return 'cleared';
    if (Array.isArray(s.guesses) && s.guesses.length > 0) return 'in-progress';
    return 'open';
  }
  if (gameId === 'meld') {
    if (mod?.isSolved(playState)) return 'cleared';
    const cells = (playState as { cells?: unknown }).cells;
    if (Array.isArray(cells) && cells.filter((cell) => cell != null).length === 1) {
      return 'cleared';
    }
    const merges = (playState as { merges?: unknown }).merges;
    if (typeof merges === 'number' && merges > 0) return 'in-progress';
    return 'open';
  }
  if (mod?.isSolved(playState)) return 'cleared';
  return 'open';
}

export const DAILY_STATUS_LABEL: Record<DailyStatus, { badge: string; word: string }> = {
  open: { badge: 'Open', word: 'open' },
  'in-progress': { badge: 'In progress', word: 'in progress' },
  cleared: { badge: 'Cleared', word: 'cleared' },
  played: { badge: 'Played', word: 'played' },
};
