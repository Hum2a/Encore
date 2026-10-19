import {
  getLanguage,
  parlanceShareText,
  validateSavedPlay,
  type ParlancePlayState,
} from '@encore/game-parlance';
import { isCuratedCatalogueToken } from '../../lib/catalogue.js';
import { playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

export const PARLANCE_ADAPTER: GameHostAdapter = {
  defaultDifficulty: (value) =>
    value && ['easy', 'medium', 'hard'].includes(value) ? value : 'easy',
  storageKey({ gameId, mode, date, difficulty, practiceToken }) {
    if (mode === 'archive' && date) return playStateKey(gameId, `archive:${date}:${difficulty}`);
    if (mode === 'practice' && !practiceToken)
      return playStateKey(gameId, `practice:${difficulty}`);
    return null;
  },
  validateSaved: (saved) => validateSavedPlay(saved.puzzle, saved.playState),
  counters(state) {
    const play = state as ParlancePlayState;
    return { moves: play.guesses.length, hints: play.hints.length };
  },
  resultProps(state) {
    const play = state as ParlancePlayState;
    return {
      failureLabel: 'Round finished',
      outcome: play.status === 'lost' ? 'lost' : 'won',
      guessesUsed: play.guesses.length,
      maxGuesses: play.puzzle.maxGuesses,
      answers: [getLanguage(play.puzzle.targetId).name],
    };
  },
  shareText: ({ playState, date }) =>
    parlanceShareText(playState as ParlancePlayState, date ?? 'Practice'),
  catalogue: true,
  nextIsRandomPractice: ({ mode, practiceToken }) =>
    mode === 'practice' && Boolean(practiceToken) && !isCuratedCatalogueToken(practiceToken!),
  difficultyChange(next, { mode, practiceToken }) {
    return mode === 'practice' && practiceToken
      ? { navigate: `/parlance/practice?difficulty=${encodeURIComponent(next)}` }
      : 'query';
  },
};
