import { isChallengeDay, latestChallenge, nextChallengeDay } from '@encore/game-summit/challenges';
import { loadSummitPrefs, saveSummitPrefs } from '../../lib/game-prefs.js';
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
const TIERS = ['easy', 'medium', 'hard'] as const;
type Tier = (typeof TIERS)[number];

export function isSummitTierParam(value: string | null | undefined): value is Tier {
  return (TIERS as readonly string[]).includes(value ?? '');
}

/** `:hard` / `:easy` for save keys off medium; medium keeps the unsuffixed keys. */
export function summitTierSuffix(difficulty: string | undefined): string {
  return difficulty && difficulty !== 'medium' && isSummitTierParam(difficulty)
    ? `:${difficulty}`
    : '';
}

/** The tier a Summit page opens at: `?difficulty=`, else the remembered one. */
export function summitDefaultTier(fromQuery: string | null): Tier {
  if (isSummitTierParam(fromQuery)) return fromQuery;
  try {
    return loadSummitPrefs().tier;
  } catch {
    return 'medium';
  }
}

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
  // Difficulty tiers (v2): the same six, a different trainer mind. Unknown
  // values fall back to the remembered tier so generation never breaks.
  defaultDifficulty: summitDefaultTier,
  difficultyChange(next, { gameId, mode, searchParams }) {
    if (!isSummitTierParam(next)) return null;
    try {
      saveSummitPrefs({ ...loadSummitPrefs(), tier: next });
    } catch {
      // Remembering the tier is a convenience only.
    }
    // Ordinary practice shares one save slot, so a new tier starts a fresh battle.
    if (mode === 'practice' && !summitPracticeDay(searchParams)) {
      return {
        navigate: `/${gameId}/practice?difficulty=${next}&token=${crypto.randomUUID()}`,
      };
    }
    return 'query';
  },
  // Saves are per tier: off medium, practice-today and archive keys carry the
  // tier (medium keeps the original keys, so existing saves still resume).
  storageKey({ gameId, mode, searchParams, date, difficulty }) {
    const tier = summitTierSuffix(difficulty);
    const day = mode === 'practice' ? summitPracticeDay(searchParams) : null;
    if (day) return playStateKey(gameId, `practice:today:${day}${tier}`);
    if (mode === 'archive' && date && tier) return playStateKey(gameId, `archive:${date}${tier}`);
    return null;
  },
  // A daily started but not finished is resumed from the archive for its date.
  fallbackKeys: ({ gameId, mode, date, difficulty }) =>
    mode === 'archive' && date ? [dailyPlayStateKey(gameId, date, difficulty)] : [],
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
