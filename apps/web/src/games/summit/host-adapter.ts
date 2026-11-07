import { practiceSeed, type AnyGameModule } from '@encore/engine-core';
import {
  battlePayload,
  battleScore,
  generateSummitPractice,
  practiceToday,
  puzzleProblem,
  resultFromState,
  summitContent,
  isSummitTier,
  toJournal,
  validateJournalShape,
  withTier,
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
import { loadLastLoss, loadRematchPuzzle } from './qol-local.js';

function fromEncoded(mod: AnyGameModule, encoded: string, tier?: string): GeneratedPuzzle {
  const decoded = mod.decode(encoded) as SummitPuzzle;
  // Staff overrides are medium puzzles; every tier plays the same six.
  const puzzle = tier && isSummitTier(tier) ? withTier(decoded, tier) : decoded;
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
  async loadPuzzle({
    gameId,
    mode,
    date,
    difficulty,
    practiceToken,
    searchParams,
    token,
    mod,
    generate,
  }) {
    // Curated "Summit trials": play the stored puzzle, never a regenerated one.
    if (mode === 'practice' && practiceToken && isCuratedCatalogueToken(practiceToken)) {
      const catalogue = await fetchGameCatalogue(gameId);
      const entry = catalogue.puzzles.find((p) => p.token === practiceToken);
      return entry ? fromEncoded(mod, entry.encoded) : null;
    }
    // Practice today's six: the day's team (staff override included) on fresh seeds.
    const day = mode === 'practice' ? summitPracticeDay(searchParams) : null;
    if (day) {
      const override = await fetchDailyOverride(gameId, 'daily', day, 'medium');
      const daily = override
        ? fromEncoded(mod, override.encoded, difficulty)
        : await generate({ seed: token, difficulty, mode: 'daily', date: day });
      const puzzle = practiceToday(
        daily.puzzle as SummitPuzzle,
        practiceSeed(gameId, `${day}:${token}`),
      );
      return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
    }
    if (mode === 'practice' && searchParams.get('preset') === 'rematch') {
      const puzzle = loadRematchPuzzle();
      if (puzzle) return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
    }
    if (mode === 'practice' && searchParams.get('preset') === 'revenge') {
      const loss = loadLastLoss();
      if (loss) return { puzzle: loss.puzzle, solution: mod.solve(loss.puzzle, 1)[0] ?? null };
    }
    if (
      mode === 'practice' &&
      searchParams.get('preset') === 'counter-types' &&
      !(practiceToken && isCuratedCatalogueToken(practiceToken))
    ) {
      const generated = generateSummitPractice(
        summitContent,
        gameId,
        practiceSeed(gameId, token),
        'role-balanced',
      );
      const puzzle = isSummitTier(difficulty)
        ? withTier(generated.puzzle, difficulty)
        : generated.puzzle;
      return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
    }
    if ((mode === 'daily' || mode === 'archive') && date) {
      const override = await fetchDailyOverride(gameId, mode, date, 'medium');
      if (override) return fromEncoded(mod, override.encoded, difficulty);
      const generated = await generate({ seed: token, difficulty, mode, date });
      const puzzle = isSummitTier(difficulty)
        ? withTier(generated.puzzle as SummitPuzzle, difficulty)
        : generated.puzzle;
      return { puzzle, solution: generated.solution };
    }
    return null;
  },
  completionExtras(state) {
    const play = state as SummitPlayState;
    const battle = battlePayload(play);
    if (!battle) return null;
    const result = resultFromState(play);
    const catalogueBestScore =
      result && play.outcome === 'won' ? battleScore(result).score : undefined;
    return catalogueBestScore !== undefined ? { battle, catalogueBestScore } : { battle };
  },
};
