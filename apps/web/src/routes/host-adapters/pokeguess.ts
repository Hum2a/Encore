import { playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

/** Sync adapter: keep @pkmn/sim out of the main bundle. */
export const POKEGUESS_ADAPTER: GameHostAdapter = {
  defaultDifficulty: () => 'medium',
  storageKey({ gameId, mode, date, practiceToken }) {
    if (mode === 'archive' && date) return playStateKey(gameId, `archive:${date}:medium`);
    if (mode === 'practice' && !practiceToken) return playStateKey(gameId, 'practice:medium');
    return null;
  },
  validateSaved: (saved) => Boolean(saved.puzzle && saved.playState),
  catalogue: false,
  rejectReason: (reason) => {
    if (reason === 'duplicate') return 'Already guessed that Pokémon.';
    if (reason === 'unknown') return 'Not a Pokémon in the National Dex.';
    return null;
  },
  nextIsRandomPractice: ({ mode }) => mode === 'practice',
  load: () => import('./pokeguess-hooks.js').then((m) => m.pokeguessHostHooks),
};
