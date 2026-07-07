import { registerGame, stubGameModule, type AnyGameModule } from '@encore/engine-core';
import { zipGameModule } from '@encore/game-zip';
import type { ComponentType } from 'react';

let initialized = false;

const modules: Record<string, AnyGameModule> = {
  stub: stubGameModule as AnyGameModule,
  zip: zipGameModule as AnyGameModule,
};

export interface GameBoardProps {
  puzzle: unknown;
  playState: unknown;
  onMove: (move: unknown) => void;
  onUndo: () => void;
  solved: boolean;
}

export function ensureGamesRegistered(): void {
  if (initialized) return;
  registerGame(stubGameModule as AnyGameModule);
  registerGame(zipGameModule as AnyGameModule);
  initialized = true;
}

export function getRegisteredGameIds(): string[] {
  ensureGamesRegistered();
  return Object.keys(modules);
}

export function isKnownGame(gameId: string): boolean {
  return gameId in modules;
}

export async function loadGameModule(gameId: string): Promise<AnyGameModule> {
  ensureGamesRegistered();
  const mod = modules[gameId];
  if (!mod) throw new Error(`Unknown game: ${gameId}`);
  return mod;
}

export async function loadGameBoard(gameId: string): Promise<ComponentType<GameBoardProps>> {
  ensureGamesRegistered();
  if (gameId === 'stub') {
    const mod = await import('./stub-board.js');
    return mod.StubBoard as ComponentType<GameBoardProps>;
  }
  if (gameId === 'zip') {
    const mod = await import('./zip-board.js');
    return mod.ZipBoard as ComponentType<GameBoardProps>;
  }
  throw new Error(`Unknown game: ${gameId}`);
}

/** @deprecated Use GameBoardProps */
export type StubBoardProps = GameBoardProps;
