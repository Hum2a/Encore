import { practiceSeed, type AnyGameModule } from '@encore/engine-core';
import {
  battlePayload,
  practiceToday,
  puzzleProblem,
  summitContent,
  toJournal,
  validateJournalShape,
  type SummitPlayState,
  type SummitPuzzle,
} from '@encore/game-summit';
import { fetchGameCatalogue, isCuratedCatalogueToken } from '../../lib/catalogue.js';
import {
  fetchDailyOverride,
  summitPracticeDay,
  type GameHostAdapter,
  type GeneratedPuzzle,
  type PersistedState,
} from '../../routes/host-adapters/index.js';
import { SUMMIT_ADAPTER } from '../../routes/host-adapters/summit.js';

function fromEncoded(mod: AnyGameModule, encoded: string): GeneratedPuzzle {
  const puzzle = mod.decode(encoded);
  return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
}

/**
 * A save is restorable when its puzzle still resolves against frozen content
 * and its journal passes the shape and bounds check. The battle itself is
 * re-simulated and hash-checked by the worker when the board mounts
 * (`useBattle`), which voids the attempt on `replay_rejected` /
 * `version_mismatch`.
 */
function validateSaved(saved: PersistedState): boolean {
  if (!SUMMIT_ADAPTER.validateSaved(saved)) return false;
  try {
    const state = saved.playState as SummitPlayState;
    if (puzzleProblem(summitContent, saved.puzzle as SummitPuzzle) !== null) return false;
    return validateJournalShape(toJournal(state)).ok;
  } catch {
    return false;
  }
}

/** Hooks that need `@encore/game-summit`; merged into `SUMMIT_ADAPTER` once it loads. */
export const summitHostHooks: Partial<GameHostAdapter> = {
  validateSaved,
  async loadPuzzle({ gameId, mode, date, practiceToken, searchParams, token, mod, generate }) {
    // Curated "Summit trials": play the stored puzzle, never a regenerated one.
    if (mode === 'practice' && practiceToken && isCuratedCatalogueToken(practiceToken)) {
      const catalogue = await fetchGameCatalogue(gameId);
      const entry = catalogue.puzzles.find((p) => p.token === practiceToken);
      return entry ? fromEncoded(mod, entry.encoded) : null;
    }
    // Practice today's six: the day's team (staff override included) on fresh seeds.
    const day = mode === 'practice' ? summitPracticeDay(searchParams) : null;
    if (day) {
      const encoded = await fetchDailyOverride(gameId, 'daily', day, 'medium');
      const daily = encoded
        ? fromEncoded(mod, encoded)
        : await generate({ seed: token, difficulty: 'medium', mode: 'daily', date: day });
      const puzzle = practiceToday(
        daily.puzzle as SummitPuzzle,
        practiceSeed(gameId, `${day}:${token}`),
      );
      return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
    }
    if ((mode === 'daily' || mode === 'archive') && date) {
      const encoded = await fetchDailyOverride(gameId, mode, date, 'medium');
      return encoded ? fromEncoded(mod, encoded) : null;
    }
    return null;
  },
  completionExtras(state) {
    const battle = battlePayload(state as SummitPlayState);
    return battle ? { battle } : null;
  },
};
