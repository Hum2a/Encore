import { GLYPH_GAME_IDS, presetForGameId } from '@encore/game-glyph';
import type { DailyStatus } from './daily-status.js';

/** Default recommended step when the ladder is fully cleared today. */
export const GLYPH_LADDER_DEFAULT_ID = 'glyph-duo';

/** Glyph > Duo > ... > Octo home ladder order (catalog presentation). */
export const GLYPH_LADDER_IDS: readonly string[] = GLYPH_GAME_IDS;

/**
 * Short step label for the home ladder strip (Glyph, Duo, ..., Octo).
 * Full catalog names stay on the tiles.
 */
export function glyphLadderStepLabel(gameId: string): string {
  const preset = presetForGameId(gameId);
  if (!preset) return gameId;
  if (preset.id === 'classic') return 'Glyph';
  return preset.displayName.replace(/^Glyph\s+/i, '');
}

export function isGlyphDailyDone(status: DailyStatus | null | undefined): boolean {
  return status === 'cleared' || status === 'played';
}

/**
 * Today's recommended ladder step: the next uncleared preset in
 * Glyph > Duo > ... > Octo order. When every step is done for the day,
 * fall back to Duo.
 */
export function pickTodaysRecommended(
  statuses: Readonly<Partial<Record<string, DailyStatus | null | undefined>>>,
  ladder: readonly string[] = GLYPH_LADDER_IDS,
  fallbackId: string = GLYPH_LADDER_DEFAULT_ID,
): string {
  for (const id of ladder) {
    if (!isGlyphDailyDone(statuses[id])) return id;
  }
  return ladder.includes(fallbackId) ? fallbackId : (ladder[0] ?? fallbackId);
}
