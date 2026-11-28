import { registerGame, stubGameModule, type AnyGameModule } from '@encore/engine-core';
import { BETA_FLAGS, hasBetaFlag, type BetaFlagDef } from '@encore/shared';
import { stitchGameModule } from '@encore/game-stitch';
import { weaveGameModule } from '@encore/game-weave';
import { quiltGameModule } from '@encore/game-quilt';
import { latticeGameModule } from '@encore/game-lattice';
import { polarGameModule } from '@encore/game-polar';
import { crestGameModule } from '@encore/game-crest';
import { rungGameModule } from '@encore/game-rung';
import { needleGameModule } from '@encore/game-needle';
import { meldGameModule } from '@encore/game-meld';
import { GLYPH_MODULES, isGlyphGameId } from '@encore/game-glyph';
import { kinshipGameModule } from '@encore/game-kinship';
import { parlanceGameModule } from '@encore/game-parlance';
import { stackGameModule } from '@encore/game-stack';
import { groveGameModule } from '@encore/game-grove';
import { ATLAS_CONTINENT_GAMES, ATLAS_MODULES, isAtlasGameId } from '@encore/game-atlas';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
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
  meld: meldGameModule as AnyGameModule,
  parlance: parlanceGameModule as AnyGameModule,
  stack: stackGameModule as AnyGameModule,
  kinship: kinshipGameModule as AnyGameModule,
  grove: groveGameModule as AnyGameModule,
  ...(Object.fromEntries(
    Object.entries(ATLAS_MODULES).map(([id, mod]) => [id, mod as AnyGameModule]),
  ) as Record<string, AnyGameModule>),
  ...(Object.fromEntries(
    Object.entries(GLYPH_MODULES).map(([id, mod]) => [id, mod as AnyGameModule]),
  ) as Record<string, AnyGameModule>),
};

/** Summit challenge ids from the generated manifest (`summit` first). */
const SUMMIT_IDS = summitChallengeIds();

/**
 * Summit challenges (`summit`, `summit-<name>`) load their module on demand:
 * the content snapshot stays out of the main bundle. The list comes from
 * frozen content, so a new challenge needs no app code.
 */
export function isSummitGameId(gameId: string): boolean {
  return SUMMIT_IDS.includes(gameId);
}

const summitLoader = (id: string) => () =>
  import('@encore/game-summit/lazy')
    .then(({ loadSummitModule }) => loadSummitModule(id) as unknown as Promise<AnyGameModule>)
    .catch((err: unknown) => {
      if (isDynamicImportFetchError(err)) recoverStaleChunkOnce();
      throw err;
    });

const LAZY_MODULES: Record<string, () => Promise<AnyGameModule>> = {
  ...Object.fromEntries(SUMMIT_IDS.map((id) => [id, summitLoader(id)])),
  pokeguess: () =>
    import('@encore/game-pokeguess').then((m) => m.pokeguessGameModule as AnyGameModule),
};
const lazyLoaded: Record<string, Promise<AnyGameModule>> = {};

export type CatalogStatus = 'live' | 'coming_soon' | 'beta';
export type CatalogFamily =
  | 'trees'
  | 'letter-guess'
  | 'grid-logic'
  | 'animal-guess'
  | 'language-guess'
  | 'technology-guess'
  | 'plant-guess'
  | 'geography'
  | 'pokemon-battle';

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

export { isGlyphGameId, isAtlasGameId };

export function isGridLogicGame(gameId: string): boolean {
  return (
    !isGlyphGameId(gameId) &&
    gameId !== 'kinship' &&
    gameId !== 'parlance' &&
    gameId !== 'stack' &&
    gameId !== 'grove' &&
    gameId !== 'pokeguess' &&
    !isAtlasGameId(gameId) &&
    !isSummitGameId(gameId)
  );
}

/** Card chip per challenge series (`series` in the challenge content). */
export const SERIES_LABEL: Readonly<Record<string, string>> = {
  classic: 'Daily battle',
  draft: 'Daily draft',
  'trainer-of-the-week': 'Trainer of the week',
  'weekly-twist': 'Weekly twist',
  event: 'Event',
  throwback: 'Throwback',
  gauntlet: 'Weekend gauntlet',
};

/**
 * One catalog entry per Summit challenge, from the generated manifest.
 */
export function summitCatalogEntries(ids: readonly string[] = SUMMIT_IDS): PlayerCatalogEntry[] {
  return ids.map((id) => {
    const info = latestChallenge(id);
    return {
      id,
      displayName: info?.name ?? id,
      family: 'pokemon-battle',
      genre: SERIES_LABEL[info?.series ?? ''] ?? 'Pokémon battle',
      blurb: info?.blurb ?? 'A Summit challenge.',
      status: 'live',
    };
  });
}

/** Player-facing catalog - Stub stays off this list for marketing/home UI. */
export const PLAYER_CATALOG: readonly PlayerCatalogEntry[] = [
  {
    id: 'atlas',
    displayName: 'Atlas',
    family: 'geography',
    genre: 'Country proximity',
    blurb: 'Find the mystery country. Each guess lights up hotter the closer you are.',
    status: 'live',
  },
  ...ATLAS_CONTINENT_GAMES.map((game) => ({
    id: game.id,
    displayName: game.displayName,
    family: 'geography' as const,
    genre: 'Country proximity',
    blurb: `Find the mystery country in ${game.continent}. Each guess lights up hotter the closer you are.`,
    status: 'live' as const,
  })),
  {
    id: 'parlance',
    displayName: 'Parlance',
    family: 'language-guess',
    genre: 'Language families',
    blurb: 'Find the mystery world language. Follow each guess through its family tree.',
    status: 'live',
  },
  {
    id: 'stack',
    displayName: 'Stack',
    family: 'technology-guess',
    genre: 'Technology tree',
    blurb: 'Find the mystery language, framework or tool. Each guess reveals a shared branch.',
    status: 'live',
  },
  {
    id: 'kinship',
    displayName: 'Kinship',
    family: 'animal-guess',
    genre: 'Animal taxonomy',
    blurb: 'Find the mystery animal. Every guess reveals a shared branch of its family tree.',
    status: 'live',
  },
  {
    id: 'grove',
    displayName: 'Grove',
    family: 'plant-guess',
    genre: 'Plant taxonomy',
    blurb: 'Find the mystery plant. Every guess reveals a shared branch of its family tree.',
    status: 'live',
  },
  {
    id: 'pokeguess',
    displayName: 'Guess that Pokémon',
    family: 'pokemon-battle',
    genre: 'Daily guess',
    blurb: 'Identify the mystery Pokémon. Match generation, type, color, and evolution clues.',
    status: 'live',
  },
  // Letter-guess family: density ladder Glyph → Duo → … → Octo (home M03).
  {
    id: 'glyph',
    displayName: 'Glyph',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'Guess the hidden word. Marks tell you which letters land and which miss.',
    status: 'live',
  },
  {
    id: 'glyph-duo',
    displayName: 'Glyph Duo',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks two hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-trio',
    displayName: 'Glyph Trio',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks three hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-quad',
    displayName: 'Glyph Quad',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks four hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-quint',
    displayName: 'Glyph Quint',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks five hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-hex',
    displayName: 'Glyph Hex',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks six hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-sept',
    displayName: 'Glyph Sept',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks seven hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-octo',
    displayName: 'Glyph Octo',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'One guess marks eight hidden words at once.',
    status: 'live',
  },
  {
    id: 'glyph-scaffold',
    displayName: 'Glyph Scaffold',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'A few correct letters are shown up front - solve with a tighter guess budget.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  {
    id: 'glyph-constraint',
    displayName: 'Glyph Constraint',
    family: 'letter-guess',
    genre: 'Letter mark',
    blurb: 'Classic letter marks - each miss also reveals a true constraint about the answer.',
    status: 'beta',
    betaFlag: 'catalog.glyph',
  },
  ...summitCatalogEntries(),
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
  {
    id: 'meld',
    displayName: 'Meld',
    family: 'grid-logic',
    genre: 'Number merge',
    blurb: 'Drag a number onto an equal neighbour and merge until one tile remains.',
    status: 'live',
  },
];

/**
 * Home page categories, in tab order. `tab` is the short tab label (the
 * familiar names, approved by the product owner on 2026-10-14; see ADR 0003).
 */
export const CATALOG_FAMILIES: readonly {
  id: CatalogFamily;
  tab: string;
  title: string;
  analog: string;
}[] = [
  { id: 'grid-logic', tab: 'LinkedIn', title: 'Grid logic', analog: 'Like LinkedIn puzzles' },
  { id: 'letter-guess', tab: 'Wordle', title: 'Letter guess', analog: 'Like Wordle' },
  {
    id: 'trees',
    tab: 'Trees',
    title: 'Trees',
    analog: 'Explore the branches of animals, plants, languages and technology',
  },
  { id: 'geography', tab: 'Geography', title: 'Geography', analog: 'Like geography globes' },
  { id: 'pokemon-battle', tab: 'Pokémon', title: 'Pokémon', analog: 'Daily battles and guesses' },
];

export function listPlayerGamesByFamily(family: CatalogFamily): readonly PlayerCatalogEntry[] {
  if (family === 'trees') {
    return PLAYER_CATALOG.filter((g) =>
      ['animal-guess', 'plant-guess', 'technology-guess', 'language-guess'].includes(g.family),
    );
  }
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
    const registry = flags ?? BETA_FLAGS;
    // Public flags (e.g. catalog.glyph) unlock beta siblings for everyone.
    const def = registry.find((f) => f.id === entry.betaFlag);
    if (def?.status === 'public') return true;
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
  onHelpVisibilityChange?: (open: boolean) => void;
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
  /** Play context (used by Summit for locks, share text and links). */
  gameId?: string;
  mode?: 'daily' | 'practice' | 'archive';
  date?: string | null;
  /** Clear this save and start a fresh puzzle (Summit's "New practice battle"). */
  onPlayAgain?: () => void;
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
  registerGame(meldGameModule as AnyGameModule);
  registerGame(kinshipGameModule as AnyGameModule);
  registerGame(parlanceGameModule as AnyGameModule);
  registerGame(stackGameModule as AnyGameModule);
  registerGame(groveGameModule as AnyGameModule);
  for (const mod of Object.values(ATLAS_MODULES)) {
    registerGame(mod as AnyGameModule);
  }
  for (const mod of Object.values(GLYPH_MODULES)) {
    registerGame(mod as AnyGameModule);
  }
  initialized = true;
}

export function getRegisteredGameIds(): string[] {
  ensureGamesRegistered();
  return [...Object.keys(modules), ...Object.keys(LAZY_MODULES)];
}

/** Stub remains available in Vite dev for engine demos; blocked in production builds. */
export function isStubAllowed(): boolean {
  return import.meta.env.DEV;
}

export function isKnownGame(gameId: string): boolean {
  if (gameId === 'stub' && !isStubAllowed()) return false;
  return gameId in modules || gameId in LAZY_MODULES;
}

export async function loadGameModule(gameId: string): Promise<AnyGameModule> {
  ensureGamesRegistered();
  if (gameId === 'stub' && !isStubAllowed()) {
    throw new Error('Stub is not available in production');
  }
  const lazy = LAZY_MODULES[gameId];
  if (lazy) {
    lazyLoaded[gameId] ??= importBoard(lazy)
      .then((mod) => {
        registerGame(mod);
        return mod;
      })
      .catch((error: unknown) => {
        // A transient content fetch must not poison this challenge for the session.
        delete lazyLoaded[gameId];
        throw error;
      });
    return lazyLoaded[gameId];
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

/**
 * One-shot full reload when a stale hashed chunk 404s after deploy. Returns
 * true when a reload was started (false if this session already tried one).
 */
export function reloadForStaleChunk(): boolean {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(CHUNK_RELOAD_KEY) !== '1') {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      location.reload();
      return true;
    }
  } catch {
    /* private mode / blocked storage */
  }
  return false;
}

/** A chunk loaded fine: allow the next stale-chunk reload. */
export function clearStaleChunkFlag(): void {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    /* ignore */
  }
}

function recoverStaleChunkOnce(): never {
  reloadForStaleChunk();
  throw new Error('Failed to load game board (stale assets). Please refresh.');
}

async function importBoard<T>(loader: () => Promise<T>): Promise<T> {
  try {
    const mod = await loader();
    clearStaleChunkFlag();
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
  if (isSummitGameId(gameId)) {
    const mod = await importBoard(() => import('./summit/summit-board.js'));
    return mod.SummitBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'pokeguess') {
    const mod = await importBoard(() => import('./pokeguess-board.js'));
    return mod.PokeGuessBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'parlance') {
    const mod = await importBoard(() => import('./parlance-board.js'));
    return mod.ParlanceBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'stack') {
    const mod = await importBoard(() => import('./stack-board.js'));
    return mod.StackBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'kinship') {
    const mod = await importBoard(() => import('./kinship-board.js'));
    return mod.KinshipBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'grove') {
    const mod = await importBoard(() => import('./grove-board.js'));
    return mod.GroveBoard as ComponentType<GameBoardProps>;
  }
  if (isAtlasGameId(gameId)) {
    const mod = await importBoard(() => import('./atlas-board.js'));
    return mod.AtlasBoard as ComponentType<GameBoardProps>;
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
  if (gameId === 'meld') {
    const mod = await importBoard(() => import('./meld-board.js'));
    return mod.MeldBoard as ComponentType<GameBoardProps>;
  }
  if (isGlyphGameId(gameId)) {
    const mod = await importBoard(() => import('./glyph-board.js'));
    return mod.GlyphBoard as ComponentType<GameBoardProps>;
  }
  throw new Error(`Unknown game: ${gameId}`);
}

/** @deprecated Use GameBoardProps */
export type StubBoardProps = GameBoardProps;
