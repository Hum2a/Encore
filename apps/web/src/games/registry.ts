import { registerGame, stubGameModule, type AnyGameModule } from '@encore/engine-core';
import { zipGameModule } from '@encore/game-zip';
import { wendGameModule } from '@encore/game-wend';
import { patchesGameModule } from '@encore/game-patches';
import type { ComponentType } from 'react';

let initialized = false;

const modules: Record<string, AnyGameModule> = {
  stub: stubGameModule as AnyGameModule,
  zip: zipGameModule as AnyGameModule,
  wend: wendGameModule as AnyGameModule,
  patches: patchesGameModule as AnyGameModule,
};

export type CatalogStatus = 'live' | 'coming_soon';

export interface PlayerCatalogEntry {
  readonly id: string;
  readonly displayName: string;
  readonly genre: string;
  readonly blurb: string;
  readonly status: CatalogStatus;
}

/** Player-facing catalog - Stub stays off this list for marketing/home UI. */
export const PLAYER_CATALOG: readonly PlayerCatalogEntry[] = [
  {
    id: 'zip',
    displayName: 'Zip',
    genre: 'Path fill',
    blurb: 'One continuous line through numbered waypoints - fill every cell.',
    status: 'live',
  },
  {
    id: 'patches',
    displayName: 'Patches',
    genre: 'Rectangle tiling',
    blurb: 'Carve the grid into rectangles that fit the clues.',
    status: 'live',
  },
  {
    id: 'wend',
    displayName: 'Wend',
    genre: 'Word path',
    blurb: 'Trace paths that spell every word - cover the grid once.',
    status: 'live',
  },
];

export function listPlayerGames(): readonly PlayerCatalogEntry[] {
  return PLAYER_CATALOG;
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
  /** Zip cosmetics (ignored by other boards). */
  haptics?: boolean;
  illegalShake?: boolean;
  pathWidth?: number;
  pathStyle?: 'solid' | 'dashed' | 'glow';
  sfx?: { enabled: boolean; volume: number; tone: 'soft' | 'bright' | 'arcade' };
}

export function ensureGamesRegistered(): void {
  if (initialized) return;
  registerGame(stubGameModule as AnyGameModule);
  registerGame(zipGameModule as AnyGameModule);
  registerGame(wendGameModule as AnyGameModule);
  registerGame(patchesGameModule as AnyGameModule);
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

export async function loadGameBoard(gameId: string): Promise<ComponentType<GameBoardProps>> {
  ensureGamesRegistered();
  if (gameId === 'stub' && !isStubAllowed()) {
    throw new Error('Stub is not available in production');
  }
  if (gameId === 'stub') {
    const mod = await import('./stub-board.js');
    return mod.StubBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'zip') {
    const mod = await import('./zip-board.js');
    return mod.ZipBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'wend') {
    const mod = await import('./wend-board.js');
    return mod.WendBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'patches') {
    const mod = await import('./patches-board.js');
    return mod.PatchesBoard as ComponentType<GameBoardProps>;
  }
  throw new Error(`Unknown game: ${gameId}`);
}

/** @deprecated Use GameBoardProps */
export type StubBoardProps = GameBoardProps;
