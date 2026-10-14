import { isChallengeDay, latestChallenge, nextChallengeDay } from '@encore/game-summit/challenges';
import { dailyPlayStateKey, playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

/** The fields of `SummitPlayState` the host reads (the package itself loads lazily). */
interface SummitStateLike {
  coached?: boolean;
  phase?: string;
  outcome?: string | null;
  turns?: ReadonlyArray<{ snapshot?: { turn?: number } }>;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Weekly challenges only have official battles on their days (the server
 * refuses results from other days). Null when `date` is an official day.
 */
export function offDayReason(gameId: string, date: string, today: string): string | null {
  if (isChallengeDay(gameId, date)) return null;
  const name = latestChallenge(gameId)?.trainer.name ?? 'This trainer';
  const next = nextChallengeDay(gameId, date > today ? date : today);
  return next
    ? `${name} isn't here on ${date === today ? 'today' : date}. Next visit: ${next} (UTC). Practice is open every day.`
    : `${name} has no more scheduled battles. Practice is open every day.`;
}

/** `?today=YYYY-MM-DD` on a practice route: practice that day's six on fresh seeds. */
export function summitPracticeDay(searchParams: URLSearchParams): string | null {
  const today = searchParams.get('today');
  return today && ISO_DATE.test(today) ? today : null;
}

function asState(state: unknown): SummitStateLike {
  return (state ?? {}) as SummitStateLike;
}

/**
 * Summit's host behaviour. Hooks that need `@encore/game-summit` (journal
 * checks, catalogue and override puzzles, practice-today, the battle
 * payload) live in `games/summit/host-adapter.ts` and load with the module.
 */
export const SUMMIT_ADAPTER: GameHostAdapter = {
  // One difficulty; a stray ?difficulty= must not break generation.
  defaultDifficulty: () => 'medium',
  storageKey({ gameId, mode, searchParams }) {
    const day = mode === 'practice' ? summitPracticeDay(searchParams) : null;
    return day ? playStateKey(gameId, `practice:today:${day}`) : null;
  },
  // A daily started but not finished is resumed from the archive for its date.
  fallbackKeys: ({ gameId, mode, date }) =>
    mode === 'archive' && date ? [dailyPlayStateKey(gameId, date, 'medium')] : [],
  adoptFallback: (saved) => asState(saved.playState).phase !== 'over',
  validateSaved(saved) {
    const puzzle = saved.puzzle as { challengeId?: unknown; teamSetIds?: unknown } | null;
    const state = asState(saved.playState);
    return (
      Boolean(puzzle) &&
      typeof puzzle!.challengeId === 'string' &&
      Array.isArray(puzzle!.teamSetIds) &&
      (state.phase === 'lead' || state.phase === 'battle' || state.phase === 'over') &&
      Array.isArray(state.turns)
    );
  },
  // Practice attempts are marked before the battle so the reducer allows undo there only.
  prepareState(mod, state, { mode }) {
    const s = state as SummitStateLike & { practice?: boolean };
    if (mode !== 'practice' || s.phase !== 'lead' || s.practice) return state;
    const marked = mod.applyMove(state, { type: 'practice' });
    return marked.valid ? marked.state : state;
  },
  playStarted: (state) => asState(state).phase === 'battle',
  counters(state) {
    const turns = asState(state).turns ?? [];
    // The coach counts as a hint (`hints_used` on the play).
    return {
      moves: turns[turns.length - 1]?.snapshot?.turn ?? 0,
      hints: asState(state).coached ? 1 : 0,
    };
  },
  ownsResult: true,
  wallClock: true,
  catalogue: true,
  pinDailyDate: true,
  canRollDate: (state) => !state || asState(state).phase === 'lead',
  blockedReason({ gameId, mode, date }, today) {
    if (mode === 'archive' && date && date >= today) {
      return "Today's battle isn't in the archive yet. Play it from Today, or pick an earlier day.";
    }
    return mode === 'practice' ? null : offDayReason(gameId, date ?? today, today);
  },
  load: () => import('../../games/summit/host-adapter.js').then((m) => m.summitHostHooks),
};
