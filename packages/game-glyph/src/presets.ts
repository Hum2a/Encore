export type GlyphPresetId = 'classic' | 'duo' | 'trio';

export interface GlyphPreset {
  readonly id: GlyphPresetId;
  readonly gameId: string;
  readonly displayName: string;
  readonly wordLength: number;
  readonly boardCount: number;
  readonly maxGuesses: number;
}

export const GLYPH_PRESETS: Record<GlyphPresetId, GlyphPreset> = {
  classic: {
    id: 'classic',
    gameId: 'glyph',
    displayName: 'Glyph',
    wordLength: 5,
    boardCount: 1,
    maxGuesses: 6,
  },
  duo: {
    id: 'duo',
    gameId: 'glyph-duo',
    displayName: 'Glyph Duo',
    wordLength: 5,
    boardCount: 2,
    maxGuesses: 7,
  },
  trio: {
    id: 'trio',
    gameId: 'glyph-trio',
    displayName: 'Glyph Trio',
    wordLength: 5,
    boardCount: 3,
    maxGuesses: 8,
  },
};

export const GLYPH_GAME_IDS = Object.values(GLYPH_PRESETS).map((p) => p.gameId);

export function isGlyphGameId(gameId: string): boolean {
  return GLYPH_GAME_IDS.includes(gameId);
}

export function presetForGameId(gameId: string): GlyphPreset | undefined {
  return Object.values(GLYPH_PRESETS).find((p) => p.gameId === gameId);
}
