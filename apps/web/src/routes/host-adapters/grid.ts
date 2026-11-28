import type { StitchPlayState, StitchPuzzle } from '@encore/game-stitch';
import type { WeavePlayState, WeavePuzzle } from '@encore/game-weave';
import type { QuiltPlayState, QuiltPuzzle } from '@encore/game-quilt';
import type { LatticePlayState, LatticePuzzle } from '@encore/game-lattice';
import type { PolarPlayState, PolarPuzzle } from '@encore/game-polar';
import type { CrestPlayState, CrestPuzzle } from '@encore/game-crest';
import type { RungPlayState, RungPuzzle } from '@encore/game-rung';
import type { NeedlePlayState, NeedlePuzzle } from '@encore/game-needle';
import { MELD_REJECT_COPY, type MeldPlayState, type MeldPuzzle } from '@encore/game-meld';
import { isCuratedCatalogueToken } from '../../lib/catalogue.js';
import { playStateKey, utcTodayIso } from '../../lib/play-state-db.js';
import type { GameHostAdapter, PersistedState, ShareInput } from './types.js';

function isValidZipSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as StitchPuzzle | null;
  const s = saved.playState as StitchPlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (!Array.isArray(p.waypoints) || p.waypoints.length < 1) return false;
  if (!Array.isArray(s.path) || s.path.length < 1) return false;
  if (p.rows * p.cols < 9) return false;
  // Regenerate pre-end-on-K boards (generatorVersion < 2).
  if (typeof p.version === 'number' && p.version < 2) return false;
  return true;
}

function isValidWendSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as WeavePuzzle | null;
  const s = saved.playState as WeavePlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (typeof p.letters !== 'string' || p.letters.length !== p.rows * p.cols) return false;
  if (!Array.isArray(p.words) || p.words.length < 1) return false;
  if (!Array.isArray(s.activePath) || !Array.isArray(s.completed)) return false;
  return true;
}

function isValidPatchesSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as QuiltPuzzle | null;
  const s = saved.playState as QuiltPlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (!Array.isArray(p.clues) || p.clues.length < 1) return false;
  if (!Array.isArray(s.regions) || s.regions.length !== p.clues.length) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidPolarSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as PolarPuzzle | null;
  const s = saved.playState as PolarPlayState | null;
  if (!p || !s) return false;
  if (p.size !== 6 && p.size !== 8) return false;
  const n = p.size * p.size;
  if (!Array.isArray(p.givens) || p.givens.length !== n) return false;
  if (!Array.isArray(s.board) || s.board.length !== n) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== n) return false;
  if (!Array.isArray(s.history)) return false;
  if (typeof p.version === 'number' && p.version < 1) return false;
  return true;
}

function isValidCrestSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as CrestPuzzle | null;
  const s = saved.playState as CrestPlayState | null;
  if (!p || !s) return false;
  if (p.size !== 5 && p.size !== 6 && p.size !== 8) return false;
  const n = p.size * p.size;
  if (!Array.isArray(p.givens) || p.givens.length !== n) return false;
  if (!Array.isArray(s.board) || s.board.length !== n) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidRungSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as RungPuzzle | null;
  const s = saved.playState as RungPlayState | null;
  if (!p || !s) return false;
  if (p.length < 3 || p.length > 5) return false;
  if (typeof p.start !== 'string' || typeof p.end !== 'string') return false;
  if (!Array.isArray(s.words) || s.words.length !== p.length) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== p.length) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidNeedleSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as NeedlePuzzle | null;
  const s = saved.playState as NeedlePlayState | null;
  if (!p || !s) return false;
  if (!Array.isArray(p.members) || p.members.length < 3) return false;
  if (!Array.isArray(p.choices) || p.choices.length < 2) return false;
  if (!Array.isArray(s.eliminated)) return false;
  if (typeof s.solutionIndex !== 'number') return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidMeldSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as MeldPuzzle | null;
  const s = saved.playState as MeldPlayState | null;
  if (!p || !s) return false;
  if (p.size !== 3 && p.size !== 4 && p.size !== 5) return false;
  const n = p.size * p.size;
  if (!Array.isArray(p.cells) || p.cells.length !== n) return false;
  if (!Array.isArray(s.cells) || s.cells.length !== n) return false;
  if (!Array.isArray(s.history)) return false;
  if (typeof p.version === 'number' && p.version < 1) return false;
  return true;
}

function isValidLatticeSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as LatticePuzzle | null;
  const s = saved.playState as LatticePlayState | null;
  if (!p || !s) return false;
  if (p.size !== 6) return false;
  if (!Array.isArray(p.givens) || p.givens.length !== 36) return false;
  if (!Array.isArray(s.board) || s.board.length !== 36) return false;
  if (!Array.isArray(s.notes) || s.notes.length !== 36) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== 36) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function stitchPathNote(playState: unknown): string {
  if (!playState || typeof playState !== 'object') return '';
  const state = playState as StitchPlayState;
  const pathLength = Array.isArray(state.path) ? state.path.length : undefined;
  const rows = state.puzzle?.rows;
  const cols = state.puzzle?.cols;
  if (pathLength == null || typeof rows !== 'number' || typeof cols !== 'number') return '';
  return ` · path ${pathLength} of ${rows * cols} cells`;
}

function stitchShareText({
  playState,
  solved,
  elapsedMs,
  currentStreak,
  date,
  difficulty,
  hintsUsed,
}: ShareInput): string | undefined {
  if (!solved) return undefined;
  const total = Math.floor(elapsedMs / 1000);
  const m = Math.floor(total / 60);
  const s = (total % 60).toString().padStart(2, '0');
  const day = date ?? utcTodayIso();
  const grid = difficulty === 'hard' ? '7×7' : difficulty === 'medium' ? '6×6' : '5×5';
  return `Encore Stitch · ${day}\n${grid} · ${m}:${s}${stitchPathNote(playState)}${currentStreak ? ` · streak ${currentStreak}` : ''}${hintsUsed ? ` · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}` : ''}`;
}

function gridAdapter(
  validateSaved: (saved: PersistedState) => boolean,
  extra: Partial<GameHostAdapter> = {},
): GameHostAdapter {
  return {
    defaultDifficulty: (fromQuery) =>
      ['easy', 'medium', 'hard'].includes(fromQuery ?? '') ? fromQuery! : 'easy',
    storageKey: (ctx) => {
      if (ctx.mode === 'practice') {
        if (ctx.practiceToken && isCuratedCatalogueToken(ctx.practiceToken))
          return playStateKey(ctx.gameId, `practice:${ctx.practiceToken}`);
        return playStateKey(
          ctx.gameId,
          `practice:${ctx.practiceToken ? `${ctx.practiceToken}:` : ''}${ctx.difficulty}`,
        );
      }
      return ctx.mode === 'archive' && ctx.date
        ? playStateKey(ctx.gameId, `archive:${ctx.date}:${ctx.difficulty}`)
        : null;
    },
    fallbackKeys: (ctx) =>
      ctx.mode === 'practice' && (!ctx.practiceToken || !isCuratedCatalogueToken(ctx.practiceToken))
        ? [playStateKey(ctx.gameId, `practice${ctx.practiceToken ? `:${ctx.practiceToken}` : ''}`)]
        : ctx.mode === 'archive' && ctx.date
          ? [playStateKey(ctx.gameId, `archive:${ctx.date}`)]
          : [],
    nextIsRandomPractice: (ctx) =>
      ctx.mode === 'practice' &&
      (!ctx.practiceToken || !isCuratedCatalogueToken(ctx.practiceToken)),
    validateSaved,
    catalogue: true,
    shareText: ({ gameId, mode, date, difficulty, elapsedMs, hintsUsed, solved }) => {
      if (!solved) return undefined;
      const name = gameId.charAt(0).toUpperCase() + gameId.slice(1);
      const seconds = Math.floor(elapsedMs / 1000);
      const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      const context = mode === 'practice' ? 'Practice' : (date ?? utcTodayIso());
      return `Encore ${name} · ${context}\n${difficulty} · ${time} · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}`;
    },
    ...extra,
  };
}

export const GRID_ADAPTERS: Record<string, GameHostAdapter> = {
  stitch: gridAdapter(isValidZipSaved, { shareText: stitchShareText }),
  weave: gridAdapter(isValidWendSaved),
  quilt: gridAdapter(isValidPatchesSaved),
  lattice: gridAdapter(isValidLatticeSaved),
  polar: gridAdapter(isValidPolarSaved),
  crest: gridAdapter(isValidCrestSaved),
  rung: gridAdapter(isValidRungSaved),
  needle: gridAdapter(isValidNeedleSaved, {
    rejectReason: (reason) =>
      reason === 'decoy'
        ? 'That category does not fit all the clues. Try another.'
        : 'Choose an available category.',
  }),
  meld: gridAdapter(isValidMeldSaved, {
    rejectReason: (reason) => (reason && MELD_REJECT_COPY[reason]) || 'Those tiles cannot merge.',
  }),
};

/** The engine demo (dev only) and any game without its own adapter. */
export const DEFAULT_ADAPTER: GameHostAdapter = {
  defaultDifficulty: (fromQuery) => fromQuery || 'medium',
  validateSaved: (saved) => Boolean(saved.puzzle && saved.playState),
  catalogue: false,
};
