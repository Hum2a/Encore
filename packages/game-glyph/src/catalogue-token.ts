import { GENERATOR_VERSION } from './types.js';

/** Curated Glyph catalogue tokens: `{gameId}-cat-v{n}-{difficulty}-{index}`. */

const GLYPH_CAT_RE =
  /^(glyph(?:-(?:duo|trio|quad|quint|hex|sept|octo))?)-cat-v(\d+)(?:-(easy|medium|hard)-(\d{4}))?/;

export function glyphCatalogueVersion(gameId: string, generatorMajor = GENERATOR_VERSION): string {
  return `${gameId}-v${generatorMajor}`;
}

export function parseGlyphCatalogueToken(
  token: string,
): { gameId: string; catalogVersion: string; difficulty?: string; index?: number } | null {
  const m = GLYPH_CAT_RE.exec(token);
  if (!m) return null;
  const gameId = m[1]!;
  const catalogVersion = `${gameId}-v${m[2]}`;
  const difficulty = m[3];
  const index = m[4] != null ? Number(m[4]) : undefined;
  return difficulty
    ? { gameId, catalogVersion, difficulty, ...(index != null ? { index } : {}) }
    : { gameId, catalogVersion };
}
