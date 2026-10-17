import {
  getPlant,
  groveShareText,
  validateSavedPlay,
  type GrovePlayState,
} from '@encore/game-grove';
import { isCuratedCatalogueToken } from '../../lib/catalogue.js';
import { playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const GROVE_ADAPTER: GameHostAdapter = {
  defaultDifficulty(fromQuery) {
    if (fromQuery && !DIFFICULTIES.includes(fromQuery)) return 'easy';
    return fromQuery || 'easy';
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
    const grove = state as GrovePlayState;
    return { moves: grove.guesses.length, hints: grove.hints.length };
  },
  resultProps(state) {
    const grove = state as GrovePlayState;
    return {
      failureLabel: 'Round finished',
      outcome: grove.status === 'lost' ? 'lost' : 'won',
      guessesUsed: grove.guesses.length,
      maxGuesses: grove.puzzle.maxGuesses,
      answers: [getPlant(grove.puzzle.targetId).name],
    };
  },
  shareText: ({ playState, date }) =>
    groveShareText(playState as GrovePlayState, date ?? 'Practice'),
  catalogue: true,
  nextIsRandomPractice: ({ mode, practiceToken }) =>
    mode === 'practice' && Boolean(practiceToken) && !isCuratedCatalogueToken(practiceToken!),
  difficultyChange(next, { mode, practiceToken }) {
    if (mode === 'practice' && practiceToken) {
      return { navigate: `/grove/practice?difficulty=${encodeURIComponent(next)}` };
    }
    return 'query';
  },
};
