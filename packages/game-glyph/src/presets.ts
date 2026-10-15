export type GlyphPresetId = 'classic' | 'duo' | 'trio' | 'quad' | 'quint' | 'hex' | 'sept' | 'octo';

export interface GlyphPreset {
  readonly id: GlyphPresetId;
  readonly gameId: string;
  readonly displayName: string;
  readonly wordLength: number;
  readonly boardCount: number;
  readonly maxGuesses: number;
}

function preset(
  id: GlyphPresetId,
  gameId: string,
  displayName: string,
  boardCount: number,
): GlyphPreset {
  return {
    id,
    gameId,
    displayName,
    wordLength: 5,
    boardCount,
    maxGuesses: 5 + boardCount,
  };
}

export const GLYPH_PRESETS: Record<GlyphPresetId, GlyphPreset> = {
  classic: preset('classic', 'glyph', 'Glyph', 1),
  duo: preset('duo', 'glyph-duo', 'Glyph Duo', 2),
  trio: preset('trio', 'glyph-trio', 'Glyph Trio', 3),
  quad: preset('quad', 'glyph-quad', 'Glyph Quad', 4),
  quint: preset('quint', 'glyph-quint', 'Glyph Quint', 5),
  hex: preset('hex', 'glyph-hex', 'Glyph Hex', 6),
  sept: preset('sept', 'glyph-sept', 'Glyph Sept', 7),
  octo: preset('octo', 'glyph-octo', 'Glyph Octo', 8),
};

export const GLYPH_GAME_IDS = Object.values(GLYPH_PRESETS).map((p) => p.gameId);

/** Beta siblings (Scaffold, Constraint) - not on the Duo…Octo ladder. */
export const GLYPH_SCAFFOLD_GAME_ID = 'glyph-scaffold';
export const GLYPH_CONSTRAINT_GAME_ID = 'glyph-constraint';
export const GLYPH_SIBLING_GAME_IDS = [
  GLYPH_SCAFFOLD_GAME_ID,
  GLYPH_CONSTRAINT_GAME_ID,
] as const;

/** Ladder presets (classic…Octo) only - excludes Scaffold / Constraint siblings. */
export function isGlyphPresetGameId(gameId: string): boolean {
  return (GLYPH_GAME_IDS as readonly string[]).includes(gameId);
}

/** Any letter-guess Glyph family id, including beta siblings. */
export function isGlyphGameId(gameId: string): boolean {
  return (
    isGlyphPresetGameId(gameId) ||
    (GLYPH_SIBLING_GAME_IDS as readonly string[]).includes(gameId)
  );
}

export function presetForGameId(gameId: string): GlyphPreset | undefined {
  return Object.values(GLYPH_PRESETS).find((p) => p.gameId === gameId);
}
