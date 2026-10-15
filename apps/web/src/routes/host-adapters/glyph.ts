import type { AnyGameModule, Difficulty } from '@encore/engine-core';
import {
  GLYPH_MODULES,
  REMAINING_CANDIDATES_DISPLAY_CAP,
  capRemainingCandidates,
  effectiveMaxGuesses,
  generateLinkedPuzzle,
  guessEfficiency,
  glyphKillerNarrative,
  glyphScoreLabel,
  glyphShareGrid,
  glyphSolveOrderLine,
  isGlyphConstraintGameId,
  isGlyphScaffoldGameId,
  parseGlyphDrill,
  presetForGameId,
  remainingCandidates,
  type GlyphDrillId,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
import type { VictoryCandidateSection } from '@encore/ui-kit';
import { isPassportGameId, recordPassportClear } from '../../lib/glyph-passport.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { apiUrl } from '../../lib/session.js';
import type { GameHostAdapter, GameMode, PersistedState, ResultProps } from './types.js';

export function glyphGameName(gameId: string): string {
  return (
    presetForGameId(gameId)?.displayName ??
    GLYPH_MODULES[gameId as keyof typeof GLYPH_MODULES]?.displayName ??
    'Glyph'
  );
}

function isValidGlyphSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as GlyphPuzzle | null;
  const s = saved.playState as GlyphPlayState | null;
  if (!p || !s) return false;
  if (typeof p.wordLength !== 'number' || typeof p.boardCount !== 'number') return false;
  if (!Array.isArray(p.answers) || p.answers.length !== p.boardCount) return false;
  if (!Array.isArray(s.guesses) || !Array.isArray(s.boards)) return false;
  if (s.boards.length !== p.boardCount) return false;
  if (s.drill != null && parseGlyphDrill(s.drill) == null) return false;
  if (
    s.revealedConstraintCount != null &&
    (typeof s.revealedConstraintCount !== 'number' || s.revealedConstraintCount < 0)
  ) {
    return false;
  }
  return s.status === 'playing' || s.status === 'won' || s.status === 'lost';
}

/**
 * Apply hard-mode prefs and practice drill flags before the first guess.
 * Drills are practice-only (ignored on daily/archive).
 */
function withGlyphConfigure(
  mod: AnyGameModule,
  state: unknown,
  prefs: { hardMode: boolean; mode: GameMode; drill?: string | null },
): unknown {
  const glyph = state as GlyphPlayState;
  if ((glyph.guesses?.length ?? 0) > 0) return state;

  const drill: GlyphDrillId | null =
    prefs.mode === 'practice' ? parseGlyphDrill(prefs.drill) : null;
  const hardMode = Boolean(prefs.hardMode) || drill === 'hard-only';
  const currentDrill = glyph.drill ?? null;
  if (glyph.hardMode === hardMode && currentDrill === drill) return state;

  const configured = mod.applyMove(state, {
    type: 'configure',
    hardMode,
    drill,
  });
  return configured.valid ? configured.state : state;
}

const DIFFS = new Set<string>(['easy', 'medium', 'hard']);

export type DailyOverridePayload = {
  encoded: string;
  /** Staff theme note when present (Glyph); Summit may omit. */
  note: string | null;
};

/**
 * Staff daily override (`GET /v1/puzzles/:game`); null (404, offline) means
 * the client generates the puzzle. Shared by Glyph and Summit.
 */
export async function fetchDailyOverride(
  gameId: string,
  mode: GameMode,
  date: string,
  difficulty: string,
): Promise<DailyOverridePayload | null> {
  try {
    const qs = new URLSearchParams({ mode, date, difficulty });
    const res = await fetch(`${apiUrl}/v1/puzzles/${encodeURIComponent(gameId)}?${qs}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { encodedPuzzle?: string; note?: string | null };
    if (typeof body.encodedPuzzle !== 'string') return null;
    const raw = typeof body.note === 'string' ? body.note.trim() : '';
    return {
      encoded: body.encodedPuzzle,
      note: raw ? raw.slice(0, 120) : null,
    };
  } catch {
    return null;
  }
}

export const GLYPH_ADAPTER: GameHostAdapter = {
  defaultDifficulty: (fromQuery) => fromQuery || 'easy',
  validateSaved: isValidGlyphSaved,
  prepareState: (mod, state, prefs) => withGlyphConfigure(mod, state, prefs),
  async loadPuzzle({ gameId, mode, date, difficulty, mod, token, searchParams }) {
    if ((mode === 'daily' || mode === 'archive') && date) {
      const override = await fetchDailyOverride(gameId, mode, date, difficulty);
      if (!override) return null;
      const puzzle = mod.decode(override.encoded);
      return {
        puzzle,
        solution: mod.solve(puzzle, 1)[0] ?? null,
        note: override.note,
      };
    }
    // Opt-in linked practice (`?linked=1`) - does not touch classic dailySeed generate.
    if (mode === 'practice' && searchParams.get('linked') === '1') {
      const preset = presetForGameId(gameId);
      if (!preset || preset.boardCount < 2 || !DIFFS.has(difficulty)) return null;
      const generated = generateLinkedPuzzle(
        { seed: token, difficulty: difficulty as Difficulty },
        preset,
      );
      return { puzzle: generated.puzzle, solution: generated.solution };
    }
    return null;
  },
  rejectReason: (reason) =>
    reason === 'short' || reason === 'unknown' || reason === 'hard' ? reason : null,
  moveSfx: (move, solved) =>
    move.type === 'type' ? 'move' : move.type === 'submit' && !solved ? 'word' : null,
  resultProps(state, stats, ctx): ResultProps {
    const glyph = state as GlyphPlayState;
    const narrative = glyphKillerNarrative(glyph);
    const afterWin = ctx?.mode === 'practice';
    const pools = remainingCandidates(glyph, { afterWin });
    const multi = glyph.puzzle.boardCount > 1;
    const candidateSections: VictoryCandidateSection[] = pools.boards.map((board) => {
      const { shown } = capRemainingCandidates(board.words, REMAINING_CANDIDATES_DISPLAY_CAP);
      return {
        ...(multi ? { label: `Board ${board.boardIndex + 1}` } : {}),
        words: shown,
        total: board.total,
      };
    });
    const maxGuesses = effectiveMaxGuesses(glyph);
    const efficiency = guessEfficiency({
      guessesUsed: glyph.guesses.length,
      boardCount: glyph.puzzle.boardCount,
      maxGuesses,
      won: glyph.status === 'won',
    });
    // Client passport (M01): stamp Duo…Octo daily wins into localStorage.
    if (
      glyph.status === 'won' &&
      ctx?.mode === 'daily' &&
      ctx.gameId &&
      ctx.date &&
      isPassportGameId(ctx.gameId)
    ) {
      recordPassportClear(ctx.gameId, ctx.date);
    }
    return {
      outcome: glyph.status === 'lost' ? 'lost' : 'won',
      guessesUsed: glyph.guesses.length,
      maxGuesses,
      answers: glyph.puzzle.answers,
      ...(narrative ? { narrative } : {}),
      ...(efficiency ? { efficiencyCaption: efficiency.caption } : {}),
      ...(candidateSections.length > 0 ? { candidateSections } : {}),
      ...(stats?.guessHistogram ? { guessHistogram: stats.guessHistogram } : {}),
    };
  },
  shareText({ playState, gameId, date }) {
    const glyph = playState as GlyphPlayState;
    if (glyph.status === 'playing') return undefined;
    const day = date ?? utcTodayIso();
    const hard = glyph.hardMode ? '*' : '';
    const order = glyphSolveOrderLine(glyph);
    // Constraint: grid + score only - never list remaining (or any) constraint labels.
    const grid = glyphShareGrid(glyph);
    const body = order ? `${grid}\n${order}` : grid;
    return `Encore ${glyphGameName(gameId)} ${glyphScoreLabel(glyph)}${hard}\n${day}\n${body}`;
  },
  catalogue: true,
};

/** Beta siblings - same Glyph host, no curated catalogue JSON while beta. */
export const GLYPH_SIBLING_ADAPTER: GameHostAdapter = {
  ...GLYPH_ADAPTER,
  catalogue: false,
};

/** @deprecated Use GLYPH_SIBLING_ADAPTER */
export const GLYPH_SCAFFOLD_ADAPTER = GLYPH_SIBLING_ADAPTER;

export function glyphFamilyAdapter(gameId: string): GameHostAdapter {
  if (isGlyphScaffoldGameId(gameId) || isGlyphConstraintGameId(gameId)) {
    return GLYPH_SIBLING_ADAPTER;
  }
  return GLYPH_ADAPTER;
}
