import { registerGame, stubGameModule } from '@encore/engine-core';
import type { AnyGameModule } from '@encore/engine-core';
import type { ComponentType } from 'react';

let initialized = false;

export function ensureGamesRegistered(): void {
  if (initialized) return;
  registerGame(stubGameModule as AnyGameModule);
  initialized = true;
}

export function getRegisteredGameIds(): string[] {
  ensureGamesRegistered();
  return ['stub'];
}

export async function loadGameModule(gameId: string): Promise<AnyGameModule> {
  ensureGamesRegistered();
  if (gameId !== 'stub') throw new Error(`Unknown game: ${gameId}`);
  return stubGameModule as AnyGameModule;
}

export interface StubBoardProps {
  puzzle: import('@encore/engine-core').StubPuzzle;
  playState: import('@encore/engine-core').StubPlayState;
  onMove: (move: import('@encore/engine-core').StubMove) => void;
  onUndo: () => void;
  solved: boolean;
}

export async function loadGameBoard(
  gameId: string,
): Promise<ComponentType<StubBoardProps>> {
  ensureGamesRegistered();
  if (gameId !== 'stub') throw new Error(`Unknown game: ${gameId}`);
  const mod = await import('./stub-board.js');
  return mod.StubBoard;
}
