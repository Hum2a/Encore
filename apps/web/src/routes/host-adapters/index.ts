import { isGlyphGameId } from '@encore/game-glyph';
import { isSummitGameId } from '../../games/registry.js';
import { ATLAS_ADAPTER } from './atlas.js';
import { glyphFamilyAdapter } from './glyph.js';
import { DEFAULT_ADAPTER, GRID_ADAPTERS } from './grid.js';
import { KINSHIP_ADAPTER } from './kinship.js';
import { SUMMIT_ADAPTER } from './summit.js';
import type { GameHostAdapter } from './types.js';

export type * from './types.js';
export { fetchDailyOverride, glyphGameName } from './glyph.js';
export { summitPracticeDay } from './summit.js';

/** The host adapter for a game id (sync; see `GameHostAdapter.load` for lazy hooks). */
export function getHostAdapter(gameId: string): GameHostAdapter {
  if (gameId === 'atlas') return ATLAS_ADAPTER;
  if (gameId === 'kinship') return KINSHIP_ADAPTER;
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
