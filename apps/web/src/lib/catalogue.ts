import {
  addBonusPuzzle,
  endlessUnlocked,
  getCatalogueProgress,
  curatedClearedCount,
  ZIP_CATALOGUE_VERSION,
  type CatalogueProgress,
} from './catalogue-progress.js';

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

let catalogueCache: CatalogueFile | null = null;
let cataloguePromise: Promise<CatalogueFile> | null = null;

export async function fetchZipCatalogue(): Promise<CatalogueFile> {
  if (catalogueCache) return catalogueCache;
  if (!cataloguePromise) {
    cataloguePromise = fetch('/catalogues/zip-v2.json')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Catalogue missing (${res.status})`);
        const data = (await res.json()) as CatalogueFile;
        catalogueCache = data;
        return data;
      })
      .catch((err) => {
        cataloguePromise = null;
        throw err;
      });
  }
  return cataloguePromise;
}

function playHrefParts(token: string, difficulty: CatalogueDifficulty): NextCataloguePlay {
  return { token, difficulty };
}

/**
 * Resolve the next catalogue (or bonus) puzzle after `currentToken`.
 * Prefers the next uncleared curated entry, then any uncleared, then a new bonus if unlocked.
 */
export async function findNextCataloguePlay(
  gameId: string,
  currentToken: string,
  preferredDifficulty?: CatalogueDifficulty | null,
): Promise<NextCataloguePlay | null> {
  const catalog = await fetchZipCatalogue();
  const progress = await getCatalogueProgress(gameId, ZIP_CATALOGUE_VERSION);
  const curated = catalog.puzzles;
  const curatedTokens = curated.map((p) => p.token);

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

  // All known puzzles cleared — spawn bonus if endless unlocked
  const cleared = curatedClearedCount(progress, curatedTokens);
  if (endlessUnlocked(cleared, catalog.counts.total)) {
    const difficulty: CatalogueDifficulty =
      preferredDifficulty === 'easy' ||
      preferredDifficulty === 'medium' ||
      preferredDifficulty === 'hard'
        ? preferredDifficulty
        : 'medium';
    const token = crypto.randomUUID();
    await addBonusPuzzle(gameId, ZIP_CATALOGUE_VERSION, token, difficulty);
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
  return token.startsWith('zip-cat-v2-');
}

export type { CatalogueProgress };
