import {
  getAnimal,
  kinshipShareText,
  validateSavedPlay,
  type KinshipPlayState,
} from '@encore/game-kinship';
import { isCuratedCatalogueToken } from '../../lib/catalogue.js';
import { playStateKey } from '../../lib/play-state-db.js';
import type { GameHostAdapter } from './types.js';

const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const KINSHIP_ADAPTER: GameHostAdapter = {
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
    const kinship = state as KinshipPlayState;
    return { moves: kinship.guesses.length, hints: kinship.hints.length };
  },
  resultProps(state) {
    const kinship = state as KinshipPlayState;
    return {
      failureLabel: 'Round finished',
      outcome: kinship.status === 'lost' ? 'lost' : 'won',
      guessesUsed: kinship.guesses.length,
      maxGuesses: kinship.puzzle.maxGuesses,
      answers: [getAnimal(kinship.puzzle.targetId).name],
    };
  },
  shareText: ({ playState, date }) =>
    kinshipShareText(playState as KinshipPlayState, date ?? 'Practice'),
  catalogue: true,
  nextIsRandomPractice: ({ mode, practiceToken }) =>
    mode === 'practice' && Boolean(practiceToken) && !isCuratedCatalogueToken(practiceToken!),
  difficultyChange(next, { mode, practiceToken }) {
    if (mode === 'practice' && practiceToken) {
      return { navigate: `/kinship/practice?difficulty=${encodeURIComponent(next)}` };
    }
    return 'query';
  },
};
