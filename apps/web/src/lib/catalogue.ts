import {
  addBonusPuzzle,
  getCatalogueProgress,
  catalogueVersionForGame,
  type CatalogueProgress,
} from './catalogue-progress.js';
import { ATLAS_GAME_IDS } from '@encore/game-atlas';
import {
  GLYPH_GAME_IDS,
  glyphCatalogueVersion,
  parseGlyphCatalogueToken,
} from '@encore/game-glyph';
import { parseParlanceCatalogueToken } from '@encore/game-parlance';
import { parseStackCatalogueToken } from '@encore/game-stack';
import { KINSHIP_BAND_COUNTS } from '@encore/game-kinship';
import { GROVE_BAND_COUNTS } from '@encore/game-grove';

export type CatalogueDifficulty = 'easy' | 'medium' | 'hard';

export interface CataloguePuzzle {
  id: number;
  token: string;
  difficulty: CatalogueDifficulty;
  seed: string;
  generatorVersion: number;
  encoded: string;
}

export interface CatalogueFile {
  version: string;
  gameId: string;
  puzzles: CataloguePuzzle[];
  counts: { easy: number; medium: number; hard: number; total: number };
}

export interface NextCataloguePlay {
  token: string;
  difficulty: CatalogueDifficulty;
  /** True when we created a new bonus puzzle for endless mode. */
  createdBonus?: boolean;
}

const catalogueCache = new Map<string, CatalogueFile>();
const cataloguePromise = new Map<string, Promise<CatalogueFile>>();

const CATALOGUE_PATH: Record<string, string> = {
  stitch: '/catalogues/stitch-v2.json',
  weave: '/catalogues/weave-v1.json',
  quilt: '/catalogues/quilt-v1.json',
  lattice: '/catalogues/lattice-v1.json',
  polar: '/catalogues/polar-v1.json',
  crest: '/catalogues/crest-v1.json',
  rung: '/catalogues/rung-v1.json',
  needle: '/catalogues/needle-v1.json',
  meld: '/catalogues/meld-v1.json',
  parlance: '/catalogues/parlance-v1.json',
  stack: '/catalogues/stack-v1.json',
  kinship: '/catalogues/kinship-v1.json',
  grove: '/catalogues/grove-v1.json',
  ...Object.fromEntries(
    ATLAS_GAME_IDS.map((id) => [id, `/catalogues/${id === 'atlas' ? 'atlas' : id}-v1.json`]),
  ),
  summit: '/catalogues/summit-v1.json',
  ...Object.fromEntries(
    GLYPH_GAME_IDS.map((id) => [id, `/catalogues/${glyphCatalogueVersion(id)}.json`]),
  ),
};

export function hasGameCatalogue(gameId: string): boolean {
  return gameId in CATALOGUE_PATH;
}

export async function fetchZipCatalogue(): Promise<CatalogueFile> {
  return fetchGameCatalogue('stitch');
}

export async function fetchGameCatalogue(gameId: string): Promise<CatalogueFile> {
  const cached = catalogueCache.get(gameId);
  if (cached) return cached;
  let pending = cataloguePromise.get(gameId);
  if (!pending) {
    const path = CATALOGUE_PATH[gameId];
    if (!path) throw new Error(`No catalogue for ${gameId}`);
    pending = fetch(path)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Catalogue missing (${res.status})`);
        const raw = (await res.json()) as CatalogueFile & { puzzles: CataloguePuzzle[] };
        const puzzles = raw.puzzles.map((p) => ({
          ...p,
          seed: p.seed ?? p.token,
          id: p.id ?? 0,
        }));
        const counts = raw.counts ?? {
          easy: puzzles.filter((p) => p.difficulty === 'easy').length,
          medium: puzzles.filter((p) => p.difficulty === 'medium').length,
          hard: puzzles.filter((p) => p.difficulty === 'hard').length,
          total: puzzles.length,
        };
        const data: CatalogueFile = {
          version: raw.version,
          gameId: raw.gameId,
          puzzles,
          counts,
        };
        catalogueCache.set(gameId, data);
        return data;
      })
      .catch((err) => {
        cataloguePromise.delete(gameId);
        throw err;
      });
    cataloguePromise.set(gameId, pending);
  }
  return pending;
}

function playHrefParts(token: string, difficulty: CatalogueDifficulty): NextCataloguePlay {
  return { token, difficulty };
}

export type FindNextCatalogueOptions = {
  /** Premium / trial required to spawn a new endless bonus puzzle. */
  allowBonus?: boolean;
};

/**
 * Resolve the next catalogue (or bonus) puzzle after `currentToken`.
 * Prefers the next uncleared curated entry, then any uncleared, then a new bonus if allowed.
 */
export async function findNextCataloguePlay(
  gameId: string,
  currentToken: string,
  preferredDifficulty?: CatalogueDifficulty | null,
  options?: FindNextCatalogueOptions,
): Promise<NextCataloguePlay | null> {
  const catalog = await fetchGameCatalogue(gameId);
  const version = catalogueVersionForGame(gameId);
  const progress = await getCatalogueProgress(gameId, version);
  const curated = catalog.puzzles;
  const allowBonus = Boolean(options?.allowBonus);

  const ordered: Array<{ token: string; difficulty: CatalogueDifficulty }> = [
    ...curated.map((p) => ({ token: p.token, difficulty: p.difficulty })),
    ...progress.bonus.map((b) => ({ token: b.token, difficulty: b.difficulty })),
  ];

  const currentIndex = ordered.findIndex((p) => p.token === currentToken);

  const isOpen = (token: string) => !progress.completed[token];

  // Forward from current, then wrap curated+bonus
  const searchOrder: typeof ordered = [];
  if (currentIndex >= 0) {
    searchOrder.push(...ordered.slice(currentIndex + 1), ...ordered.slice(0, currentIndex));
  } else {
    searchOrder.push(...ordered);
  }

  const nextOpen = searchOrder.find((p) => isOpen(p.token));
  if (nextOpen) return playHrefParts(nextOpen.token, nextOpen.difficulty);

  // Queue exhausted - spawn endless bonus only for Premium / trial
  if (allowBonus) {
    const difficulty: CatalogueDifficulty =
      preferredDifficulty === 'easy' ||
      preferredDifficulty === 'medium' ||
      preferredDifficulty === 'hard'
        ? preferredDifficulty
        : 'medium';
    const token = crypto.randomUUID();
    await addBonusPuzzle(gameId, version, token, difficulty);
    return { token, difficulty, createdBonus: true };
  }

  // Fallback: sequential next even if already cleared (replay queue)
  if (currentIndex >= 0 && currentIndex < ordered.length - 1) {
    const n = ordered[currentIndex + 1]!;
    return playHrefParts(n.token, n.difficulty);
  }
  if (ordered.length > 0 && currentIndex !== 0) {
    const n = ordered[0]!;
    return playHrefParts(n.token, n.difficulty);
  }

  return null;
}

export function isCuratedCatalogueToken(token: string): boolean {
  return (
    Boolean(parseParlanceCatalogueToken(token)) ||
    Boolean(parseStackCatalogueToken(token)) ||
    token.startsWith('stitch-cat-v2-') ||
    token.startsWith('weave-cat-v1-') ||
    token.startsWith('quilt-cat-v1-') ||
    token.startsWith('lattice-cat-v1-') ||
    token.startsWith('polar-cat-v1-') ||
    token.startsWith('crest-cat-v1-') ||
    token.startsWith('rung-cat-v1-') ||
    token.startsWith('needle-cat-v1-') ||
    token.startsWith('meld-cat-v1-') ||
    /^kinship-cat-v1-(easy|medium|hard)-\d{4}$/.test(token) ||
    /^grove-cat-v1-(easy|medium|hard)-\d{4}$/.test(token) ||
    /^atlas-cat-v1-medium-\d{4}$/.test(token) ||
    /^(europe|africa|asia|north-america|south-america|oceania)-cat-v1-medium-\d{4}$/.test(token) ||
    /^summit-cat-v1-medium-\d{4}$/.test(token) ||
    Boolean(parseGlyphCatalogueToken(token))
  );
}

/** Band sizes used when assigning sequential catalogue `#id` (must match catalogue scripts). */
const CATALOGUE_BAND_EASY: Record<string, number> = {
  stitch: 400,
  quilt: 400,
  weave: 40,
  lattice: 400,
  polar: 40,
  crest: 40,
  rung: 40,
  needle: 40,
  meld: 40,
  glyph: 80,
  'glyph-duo': 80,
  'glyph-trio': 80,
  'glyph-quad': 80,
  'glyph-quint': 80,
  'glyph-hex': 80,
  'glyph-sept': 80,
  'glyph-octo': 80,
};
const CATALOGUE_BAND_MEDIUM: Record<string, number> = {
  stitch: 400,
  quilt: 400,
  weave: 40,
  lattice: 400,
  polar: 40,
  crest: 40,
  rung: 40,
  needle: 40,
  meld: 40,
  glyph: 80,
  'glyph-duo': 80,
  'glyph-trio': 80,
  'glyph-quad': 80,
  'glyph-quint': 80,
  'glyph-hex': 80,
  'glyph-sept': 80,
  'glyph-octo': 80,
};

/**
 * Display id for a curated token (`#12`), matching catalogue list numbering.
 * Returns null for non-curated / unparseable tokens.
 */
export function curatedCataloguePuzzleId(token: string): number | null {
  if (token.startsWith('parlance-cat-'))
    return parseParlanceCatalogueToken(token)?.puzzleId ?? null;
  if (token.startsWith('stack-cat-')) return parseStackCatalogueToken(token)?.puzzleId ?? null;
  const atlas =
    /^atlas-cat-v1-medium-(\d{4})$/.exec(token) ??
    /^(?:europe|africa|asia|north-america|south-america|oceania)-cat-v1-medium-(\d{4})$/.exec(
      token,
    );
  if (atlas) {
    return Number(atlas[1]) + 1;
  }
  const grove = /^grove-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(token);
  if (grove) {
    const difficulty = grove[1] as CatalogueDifficulty;
    const index = Number(grove[2]);
    if (index >= GROVE_BAND_COUNTS[difficulty]) return null;
    return (
      index +
      1 +
      (difficulty === 'easy' ? 0 : GROVE_BAND_COUNTS.easy) +
      (difficulty === 'hard' ? GROVE_BAND_COUNTS.medium : 0)
    );
  }
  const kinship = /^kinship-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(token);
  if (kinship) {
    const difficulty = kinship[1] as CatalogueDifficulty;
    const index = Number(kinship[2]);
    if (index >= KINSHIP_BAND_COUNTS[difficulty]) return null;
    return (
      index +
      1 +
      (difficulty === 'easy' ? 0 : KINSHIP_BAND_COUNTS.easy) +
      (difficulty === 'hard' ? KINSHIP_BAND_COUNTS.medium : 0)
    );
  }
  const glyph = parseGlyphCatalogueToken(token);
  if (glyph?.difficulty != null && glyph.index != null) {
    const easyN = CATALOGUE_BAND_EASY[glyph.gameId] ?? 80;
    const mediumN = CATALOGUE_BAND_MEDIUM[glyph.gameId] ?? 80;
    if (glyph.difficulty === 'easy') return glyph.index + 1;
    if (glyph.difficulty === 'medium') return easyN + glyph.index + 1;
    return easyN + mediumN + glyph.index + 1;
  }
  const m =
    /^(stitch-cat-v2|weave-cat-v1|quilt-cat-v1|lattice-cat-v1|polar-cat-v1|crest-cat-v1|rung-cat-v1|needle-cat-v1|meld-cat-v1)-(easy|medium|hard)-(\d{4})$/.exec(
      token,
    );
  if (!m) return null;
  const prefix = m[1]!;
  const difficulty = m[2] as CatalogueDifficulty;
  const index = Number(m[3]);
  if (!Number.isInteger(index) || index < 0) return null;
  const gameId = prefix.startsWith('stitch')
    ? 'stitch'
    : prefix.startsWith('weave')
      ? 'weave'
      : prefix.startsWith('quilt')
        ? 'quilt'
        : prefix.startsWith('polar')
          ? 'polar'
          : prefix.startsWith('crest')
            ? 'crest'
            : prefix.startsWith('rung')
              ? 'rung'
              : prefix.startsWith('needle')
                ? 'needle'
                : prefix.startsWith('meld')
                  ? 'meld'
                  : 'lattice';
  const easyN = CATALOGUE_BAND_EASY[gameId] ?? 400;
  const mediumN = CATALOGUE_BAND_MEDIUM[gameId] ?? 400;
  if (difficulty === 'easy') return index + 1;
  if (difficulty === 'medium') return easyN + index + 1;
  return easyN + mediumN + index + 1;
}

export type { CatalogueProgress };
