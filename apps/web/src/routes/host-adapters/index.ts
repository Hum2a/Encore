import { isAtlasGameId } from '@encore/game-atlas';
import { isGlyphGameId } from '@encore/game-glyph';
import { isSummitGameId } from '../../games/registry.js';
import { ATLAS_ADAPTER } from './atlas.js';
import { glyphFamilyAdapter } from './glyph.js';
import { DEFAULT_ADAPTER, GRID_ADAPTERS } from './grid.js';
import { PARLANCE_ADAPTER } from './parlance.js';
import { STACK_ADAPTER } from './stack.js';
import { KINSHIP_ADAPTER } from './kinship.js';
import { GROVE_ADAPTER } from './grove.js';
import { POKEGUESS_ADAPTER } from './pokeguess.js';
import { SUMMIT_ADAPTER } from './summit.js';
import type { GameHostAdapter } from './types.js';

export type * from './types.js';
export { fetchDailyOverride, glyphGameName } from './glyph.js';
export { summitPracticeDay } from './summit.js';

/** The host adapter for a game id (sync; see `GameHostAdapter.load` for lazy hooks). */
export function getHostAdapter(gameId: string): GameHostAdapter {
  if (isAtlasGameId(gameId)) return ATLAS_ADAPTER;
  if (gameId === 'parlance') return PARLANCE_ADAPTER;
  if (gameId === 'stack') return STACK_ADAPTER;
  if (gameId === 'kinship') return KINSHIP_ADAPTER;
  if (gameId === 'grove') return GROVE_ADAPTER;
  if (gameId === 'pokeguess') return POKEGUESS_ADAPTER;
  if (isGlyphGameId(gameId)) return glyphFamilyAdapter(gameId);
  if (isSummitGameId(gameId)) return SUMMIT_ADAPTER;
  return GRID_ADAPTERS[gameId] ?? DEFAULT_ADAPTER;
}

/** The adapter with its lazy hooks merged in (call once the game module has loaded). */
export async function loadHostAdapter(gameId: string): Promise<GameHostAdapter> {
  const base = getHostAdapter(gameId);
  if (!base.load) return base;
  return { ...base, ...(await base.load()) };
}
