import type { GlyphDrillId, GlyphPlayState } from './types.js';

/** Practice-only drill ids (P02). Not competitive boards; no streaks. */
export const GLYPH_DRILL_IDS = ['greens-in-3', 'hard-only', 'keyboard-only'] as const;

export const GLYPH_DRILL_META: Record<
  GlyphDrillId,
  { readonly title: string; readonly shortLabel: string; readonly detail: string }
> = {
  'greens-in-3': {
    title: 'Greens in 3',
    shortLabel: 'Greens in 3',
    detail: 'Solve in three guesses. Practice only - no streak.',
  },
  'hard-only': {
    title: 'Hard only',
    shortLabel: 'Hard only',
    detail: 'Hard mode is forced for the whole run.',
  },
  'keyboard-only': {
    title: 'Keyboard only',
    shortLabel: 'Keyboard only',
    detail:
      'Board tiles hide mark colours while you play - read the keyboard after each submit.',
  },
};

export function isGlyphDrillId(value: unknown): value is GlyphDrillId {
  return (
    typeof value === 'string' && (GLYPH_DRILL_IDS as readonly string[]).includes(value)
  );
}

export function parseGlyphDrill(raw: string | null | undefined): GlyphDrillId | null {
  if (!raw) return null;
  return isGlyphDrillId(raw) ? raw : null;
}

/** Guess budget for the active drill (greens-in-3 caps at 3). */
export function effectiveMaxGuesses(state: Pick<GlyphPlayState, 'puzzle' | 'drill'>): number {
  const base = state.puzzle.maxGuesses;
  if (state.drill === 'greens-in-3') return Math.min(3, base);
  return base;
}

export function glyphDrillForcesHardMode(drill: GlyphDrillId | null | undefined): boolean {
  return drill === 'hard-only';
}

/** Hide coloured board marks until the row is submitted (keyboard still updates). */
export function glyphDrillHidesBoardMarks(drill: GlyphDrillId | null | undefined): boolean {
  return drill === 'keyboard-only';
}
