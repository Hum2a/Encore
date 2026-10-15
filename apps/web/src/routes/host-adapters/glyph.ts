import type { AnyGameModule } from '@encore/engine-core';
import {
  glyphKillerNarrative,
  glyphScoreLabel,
  glyphShareGrid,
  glyphSolveOrderLine,
  presetForGameId,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { apiUrl } from '../../lib/session.js';
import type { GameHostAdapter, GameMode, PersistedState } from './types.js';

export function glyphGameName(gameId: string): string {
  return presetForGameId(gameId)?.displayName ?? 'Glyph';
}

function isValidGlyphSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as GlyphPuzzle | null;
  const s = saved.playState as GlyphPlayState | null;
  if (!p || !s) return false;
  if (typeof p.wordLength !== 'number' || typeof p.boardCount !== 'number') return false;
  if (!Array.isArray(p.answers) || p.answers.length !== p.boardCount) return false;
  if (!Array.isArray(s.guesses) || !Array.isArray(s.boards)) return false;
  if (s.boards.length !== p.boardCount) return false;
  return s.status === 'playing' || s.status === 'won' || s.status === 'lost';
}

function withGlyphHardMode(mod: AnyGameModule, state: unknown, enabled: boolean): unknown {
  if (!enabled) return state;
  const glyph = state as GlyphPlayState;
  if ((glyph.guesses?.length ?? 0) > 0 || glyph.hardMode) return state;
  const configured = mod.applyMove(state, { type: 'configure', hardMode: true });
  return configured.valid ? configured.state : state;
}

/**
 * Staff daily override (`GET /v1/puzzles/:game`); null (404, offline) means
 * the client generates the puzzle. Shared by Glyph and Summit.
 */
export async function fetchDailyOverride(
  gameId: string,
  mode: GameMode,
  date: string,
  difficulty: string,
): Promise<string | null> {
  try {
    const qs = new URLSearchParams({ mode, date, difficulty });
    const res = await fetch(`${apiUrl}/v1/puzzles/${encodeURIComponent(gameId)}?${qs}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { encodedPuzzle?: string };
    return typeof body.encodedPuzzle === 'string' ? body.encodedPuzzle : null;
  } catch {
    return null;
  }
}

export const GLYPH_ADAPTER: GameHostAdapter = {
  defaultDifficulty: (fromQuery) => fromQuery || 'easy',
  validateSaved: isValidGlyphSaved,
  prepareState: (mod, state, prefs) => withGlyphHardMode(mod, state, prefs.hardMode),
  async loadPuzzle({ gameId, mode, date, difficulty, mod }) {
    if ((mode !== 'daily' && mode !== 'archive') || !date) return null;
    const encoded = await fetchDailyOverride(gameId, mode, date, difficulty);
    if (!encoded) return null;
    const puzzle = mod.decode(encoded);
    return { puzzle, solution: mod.solve(puzzle, 1)[0] ?? null };
  },
  rejectReason: (reason) =>
    reason === 'short' || reason === 'unknown' || reason === 'hard' ? reason : null,
  moveSfx: (move, solved) =>
    move.type === 'type' ? 'move' : move.type === 'submit' && !solved ? 'word' : null,
  resultProps(state, stats) {
    const glyph = state as GlyphPlayState;
    const narrative = glyphKillerNarrative(glyph);
    return {
      outcome: glyph.status === 'lost' ? 'lost' : 'won',
      guessesUsed: glyph.guesses.length,
      maxGuesses: glyph.puzzle.maxGuesses,
      answers: glyph.puzzle.answers,
      ...(narrative ? { narrative } : {}),
      ...(stats?.guessHistogram ? { guessHistogram: stats.guessHistogram } : {}),
    };
  },
  shareText({ playState, gameId, date }) {
    const glyph = playState as GlyphPlayState;
    if (glyph.status === 'playing') return undefined;
    const day = date ?? utcTodayIso();
    const hard = glyph.hardMode ? '*' : '';
    const order = glyphSolveOrderLine(glyph);
    const grid = glyphShareGrid(glyph);
    const body = order ? `${grid}\n${order}` : grid;
    return `Encore ${glyphGameName(gameId)} ${glyphScoreLabel(glyph)}${hard}\n${day}\n${body}`;
  },
  catalogue: true,
};
