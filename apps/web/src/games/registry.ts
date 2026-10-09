import { registerGame, stubGameModule, type AnyGameModule } from '@encore/engine-core';
import { hasBetaFlag, type BetaFlagDef } from '@encore/shared';
import { stitchGameModule } from '@encore/game-stitch';
import { weaveGameModule } from '@encore/game-weave';
import { quiltGameModule } from '@encore/game-quilt';
import { latticeGameModule } from '@encore/game-lattice';
import { polarGameModule } from '@encore/game-polar';
import { crestGameModule } from '@encore/game-crest';
import { rungGameModule } from '@encore/game-rung';
import { needleGameModule } from '@encore/game-needle';
import { GLYPH_MODULES, isGlyphGameId } from '@encore/game-glyph';
import { kinshipGameModule } from '@encore/game-kinship';
import type { ComponentType } from 'react';

let initialized = false;

const modules: Record<string, AnyGameModule> = {
  stub: stubGameModule as AnyGameModule,
  stitch: stitchGameModule as AnyGameModule,
  weave: weaveGameModule as AnyGameModule,
  quilt: quiltGameModule as AnyGameModule,
  lattice: latticeGameModule as AnyGameModule,
  polar: polarGameModule as AnyGameModule,
  crest: crestGameModule as AnyGameModule,
  rung: rungGameModule as AnyGameModule,
  needle: needleGameModule as AnyGameModule,
  kinship: kinshipGameModule as AnyGameModule,
  ...(Object.fromEntries(
    Object.entries(GLYPH_MODULES).map(([id, mod]) => [id, mod as AnyGameModule]),
  ) as Record<string, AnyGameModule>),
};

export type CatalogStatus = 'live' | 'coming_soon' | 'beta';
export type CatalogFamily = 'letter-guess' | 'grid-logic' | 'animal-guess';

export interface PlayerCatalogEntry {
  readonly id: string;
  readonly displayName: string;
  readonly family: CatalogFamily;
  readonly genre: string;
  readonly blurb: string;
  readonly status: CatalogStatus;
  /** Required when `status === 'beta'` - id from `@encore/shared` BETA_FLAGS. */
  readonly betaFlag?: string;
}

export { isGlyphGameId };

export function isGridLogicGame(gameId: string): boolean {
  return !isGlyphGameId(gameId) && gameId !== 'kinship';
}

/** Player-facing catalog - Stub stays off this list for marketing/home UI. */
export const PLAYER_CATALOG: readonly PlayerCatalogEntry[] = [
  {
    id: 'kinship',
    displayName: 'Kinship',
    family: 'animal-guess',
    genre: 'Animal taxonomy',
    blurb: 'Find the mystery animal. Every guess reveals a shared branch of its family tree.',
    status: 'live',
  },
  {
    id: 'glyph',
    displayName: 'Glyph',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'Guess the hidden word. Marks tell you which letters land and which miss.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-duo',
    displayName: 'Glyph Duo',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks two hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-trio',
    displayName: 'Glyph Trio',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks three hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-quad',
    displayName: 'Glyph Quad',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks four hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-quint',
    displayName: 'Glyph Quint',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks five hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-hex',
    displayName: 'Glyph Hex',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks six hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-sept',
    displayName: 'Glyph Sept',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks seven hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-octo',
    displayName: 'Glyph Octo',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks eight hidden words at once.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'stitch',
    displayName: 'Stitch',
    family: 'grid-logic',
    genre: 'Path fill',
    blurb: 'One continuous line through numbered waypoints - fill every cell.',
    status: 'live',
  },
  {
    id: 'quilt',
    displayName: 'Quilt',
    family: 'grid-logic',
    genre: 'Rectangle tiling',
    blurb: 'Carve the grid into rectangles that fit the clues.',
    status: 'live',
  },
  {
    id: 'weave',
    displayName: 'Weave',
    family: 'grid-logic',
    genre: 'Word path',
    blurb: 'Trace paths that spell every word - cover the grid once.',
    status: 'live',
  },
  {
    id: 'lattice',
    displayName: 'Lattice',
    family: 'grid-logic',
    genre: 'Number grid',
    blurb: 'Fill every row, column, and box with digits once - no repeats.',
    status: 'beta',
    betaFlag: 'catalog.lattice',
  },
  {
    id: 'polar',
    displayName: 'Polar',
    family: 'grid-logic',
    genre: 'Binary tiles',
    blurb: 'Paint cells with two values - balance the grid and avoid runs of three.',
    status: 'beta',
    betaFlag: 'catalog.polar',
  },
  {
    id: 'crest',
    displayName: 'Crest',
    family: 'grid-logic',
    genre: 'Placement',
    blurb: 'Place marks so none share a row, column, or diagonal.',
    status: 'beta',
    betaFlag: 'catalog.crest',
  },
  {
    id: 'rung',
    displayName: 'Rung',
    family: 'grid-logic',
    genre: 'Word ladder',
    blurb: 'Climb the ladder - change one letter at a time to reach the top.',
    status: 'beta',
    betaFlag: 'catalog.rung',
  },
  {
    id: 'needle',
    displayName: 'Needle',
    family: 'grid-logic',
    genre: 'Category guess',
    blurb: 'Use the clues to narrow in on the shared category.',
    status: 'beta',
    betaFlag: 'catalog.needle',
  },
];

export const CATALOG_FAMILIES: readonly { id: CatalogFamily; title: string; analog: string }[] = [
  { id: 'letter-guess', title: 'Letter guess', analog: 'Like Wordle' },
  { id: 'grid-logic', title: 'Grid logic', analog: 'Like LinkedIn puzzles' },
  { id: 'animal-guess', title: 'Animal guess', analog: 'Follow the family tree' },
];

export function listPlayerGamesByFamily(family: CatalogFamily): readonly PlayerCatalogEntry[] {
  return PLAYER_CATALOG.filter((g) => g.family === family);
}

export function listPlayerGames(): readonly PlayerCatalogEntry[] {
  return PLAYER_CATALOG;
}

/** Live always; beta only with membership + active flag; coming_soon never. */
export function isCatalogEntryUnlocked(
  entry: PlayerCatalogEntry,
  isBetaTester: boolean,
  flags?: readonly BetaFlagDef[],
): boolean {
  if (entry.status === 'live') return true;
  if (entry.status === 'beta' && entry.betaFlag) {
    return hasBetaFlag(isBetaTester, entry.betaFlag, flags);
  }
  return false;
}

/** Player-catalog entry for a game id, if any. */
export function getPlayerCatalogEntry(gameId: string): PlayerCatalogEntry | undefined {
  return PLAYER_CATALOG.find((g) => g.id === gameId);
}

/**
 * True when deep links / game host may load this catalog game.
 * Unknown / non-catalog ids (e.g. stub in DEV) are allowed for known modules.
 */
export function isCatalogGameAccessible(gameId: string, isBetaTester: boolean): boolean {
  const entry = getPlayerCatalogEntry(gameId);
  if (!entry) return true;
  return isCatalogEntryUnlocked(entry, isBetaTester);
}

export interface GameBoardProps {
  puzzle: unknown;
  playState: unknown;
  /** Returns false when the move was rejected. */
  onMove: (move: unknown) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  /** Developer peek - game-specific solution payload. */
  solution?: unknown;
  revealSolution?: boolean;
  shakeToken?: number;
  assistive?: boolean;
  replayPath?: readonly number[] | null;
  /** Stitch cosmetics (ignored by other boards). */
  haptics?: boolean;
  illegalShake?: boolean;
  pathWidth?: number;
  pathStyle?: 'solid' | 'dashed' | 'glow';
  sfx?: { enabled: boolean; volume: number; tone: 'soft' | 'bright' | 'arcade' };
  rejectReason?: string | null;
  tileFlip?: boolean;
}

export function ensureGamesRegistered(): void {
  if (initialized) return;
  registerGame(stubGameModule as AnyGameModule);
  registerGame(stitchGameModule as AnyGameModule);
  registerGame(weaveGameModule as AnyGameModule);
  registerGame(quiltGameModule as AnyGameModule);
  registerGame(latticeGameModule as AnyGameModule);
  registerGame(polarGameModule as AnyGameModule);
  registerGame(crestGameModule as AnyGameModule);
  registerGame(rungGameModule as AnyGameModule);
  registerGame(needleGameModule as AnyGameModule);
  registerGame(kinshipGameModule as AnyGameModule);
  for (const mod of Object.values(GLYPH_MODULES)) {
    registerGame(mod as AnyGameModule);
  }
  initialized = true;
}

export function getRegisteredGameIds(): string[] {
  ensureGamesRegistered();
  return Object.keys(modules);
}

/** Stub remains available in Vite dev for engine demos; blocked in production builds. */
export function isStubAllowed(): boolean {
  return import.meta.env.DEV;
}

export function isKnownGame(gameId: string): boolean {
  if (gameId === 'stub' && !isStubAllowed()) return false;
  return gameId in modules;
}

export async function loadGameModule(gameId: string): Promise<AnyGameModule> {
  ensureGamesRegistered();
  if (gameId === 'stub' && !isStubAllowed()) {
    throw new Error('Stub is not available in production');
  }
  const mod = modules[gameId];
  if (!mod) throw new Error(`Unknown game: ${gameId}`);
  return mod;
}

const CHUNK_RELOAD_KEY = 'encore:chunk-reload';

function isDynamicImportFetchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Failed to fetch dynamically imported module/i.test(msg);
}

/** One-shot full reload when a stale hashed chunk 404s after deploy. */
function recoverStaleChunkOnce(): never {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(CHUNK_RELOAD_KEY) !== '1') {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      location.reload();
    }
  } catch {
    /* private mode / blocked storage */
  }
  throw new Error('Failed to load game board (stale assets). Please refresh.');
}

async function importBoard<T>(loader: () => Promise<T>): Promise<T> {
  try {
    const mod = await loader();
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      /* ignore */
    }
    return mod;
  } catch (err) {
    if (isDynamicImportFetchError(err)) {
      recoverStaleChunkOnce();
    }
    throw err;
  }
}

export async function loadGameBoard(gameId: string): Promise<ComponentType<GameBoardProps>> {
  ensureGamesRegistered();
  if (gameId === 'kinship') {
    const mod = await importBoard(() => import('./kinship-board.js'));
    return mod.KinshipBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'stub' && !isStubAllowed()) {
    throw new Error('Stub is not available in production');
  }
  if (gameId === 'stub') {
    const mod = await importBoard(() => import('./stub-board.js'));
    return mod.StubBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'stitch') {
    const mod = await importBoard(() => import('./stitch-board.js'));
    return mod.StitchBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'weave') {
    const mod = await importBoard(() => import('./weave-board.js'));
    return mod.WeaveBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'quilt') {
    const mod = await importBoard(() => import('./quilt-board.js'));
    return mod.QuiltBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'lattice') {
    const mod = await importBoard(() => import('./lattice-board.js'));
    return mod.LatticeBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'polar') {
    const mod = await importBoard(() => import('./polar-board.js'));
    return mod.PolarBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'crest') {
    const mod = await importBoard(() => import('./crest-board.js'));
    return mod.CrestBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'rung') {
    const mod = await importBoard(() => import('./rung-board.js'));
    return mod.RungBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'needle') {
    const mod = await importBoard(() => import('./needle-board.js'));
    return mod.NeedleBoard as ComponentType<GameBoardProps>;
  }
  if (isGlyphGameId(gameId)) {
    const mod = await importBoard(() => import('./glyph-board.js'));
    return mod.GlyphBoard as ComponentType<GameBoardProps>;
  }
  throw new Error(`Unknown game: ${gameId}`);
}

/** @deprecated Use GameBoardProps */
export type StubBoardProps = GameBoardProps;
