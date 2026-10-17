import {
  atlasDisplayName,
  atlasShareText,
  getCountry,
  validateSavedPlay,
  type AtlasPlayState,
} from '@encore/game-atlas';
import { isCuratedCatalogueToken } from '../../lib/catalogue.js';
import { playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

export const ATLAS_ADAPTER: GameHostAdapter = {
  defaultDifficulty(fromQuery) {
    if (fromQuery && fromQuery !== 'medium') return 'medium';
    return fromQuery || 'medium';
  },
  storageKey({ gameId, mode, date, difficulty, practiceToken }) {
    if (mode === 'archive' && date) return playStateKey(gameId, `archive:${date}:${difficulty}`);
    if (mode === 'practice' && !practiceToken) {
      return playStateKey(gameId, `practice:${difficulty}`);
    }
    return null;
  },
  validateSaved: (saved) => validateSavedPlay(saved.puzzle, saved.playState),
  counters(state) {
    const atlas = state as AtlasPlayState;
    return { moves: atlas.guesses.length, hints: atlas.hints.length };
  },
  resultProps(state) {
    const atlas = state as AtlasPlayState;
    return {
      failureLabel: 'Round finished',
      outcome: atlas.status === 'lost' ? 'lost' : 'won',
      guessesUsed: atlas.guesses.length,
      answers: [getCountry(atlas.puzzle.targetId).name],
    };
  },
  shareText: ({ playState, date, gameId }) =>
    atlasShareText(playState as AtlasPlayState, date ?? 'Practice', atlasDisplayName(gameId)),
  catalogue: true,
  nextIsRandomPractice: ({ mode, practiceToken }) =>
    mode === 'practice' && Boolean(practiceToken) && !isCuratedCatalogueToken(practiceToken!),
  difficultyChange() {
    return 'query';
  },
};
