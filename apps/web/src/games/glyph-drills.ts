import {
  GLYPH_DRILL_IDS,
  GLYPH_DRILL_META,
  parseGlyphDrill,
  type GlyphDrillId,
} from '@encore/game-glyph';

export { GLYPH_DRILL_IDS, GLYPH_DRILL_META, parseGlyphDrill };
export type { GlyphDrillId };

/** Build a fresh practice URL for a Glyph drill (new token each time). */
export function glyphDrillPracticeUrl(
  gameId: string,
  drill: GlyphDrillId,
  difficulty = 'easy',
): string {
  const token = crypto.randomUUID();
  const qs = new URLSearchParams({
    drill,
    token,
    difficulty,
  });
  return `/${gameId}/practice?${qs.toString()}`;
}

export function glyphDrillFromSearchParams(searchParams: URLSearchParams): GlyphDrillId | null {
  return parseGlyphDrill(searchParams.get('drill'));
}
