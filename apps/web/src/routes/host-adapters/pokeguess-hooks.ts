import {
  getSpeciesById,
  pokeguessShareText,
  validateSavedPlay,
  type PokeGuessPlayState,
} from '@encore/game-pokeguess';
import type { GameHostAdapter } from './types.js';

export const pokeguessHostHooks: Partial<GameHostAdapter> = {
  validateSaved: (saved) => validateSavedPlay(saved.puzzle, saved.playState),
  counters(state) {
    const play = state as PokeGuessPlayState;
    return { moves: play.guesses.length, hints: 0 };
  },
  resultProps(state) {
    const play = state as PokeGuessPlayState;
    const name = getSpeciesById(play.puzzle.targetSpeciesId)?.name ?? play.puzzle.targetSpeciesId;
    return {
      outcome: 'won',
      guessesUsed: play.guesses.length,
      answers: play.won ? [name] : [],
    };
  },
  shareText: ({ playState, date }) =>
    pokeguessShareText(playState as PokeGuessPlayState, date ?? 'Practice'),
};
