import { getLanguage } from './taxonomy.js';
import type { ParlancePlayState } from './types.js';

export function parlanceShareText(state: ParlancePlayState, date: string): string {
  const result =
    state.status === 'won' ? String(state.guesses.length) : state.status === 'lost' ? 'X' : '?';
  const target = getLanguage(state.puzzle.targetId);
  const marks = state.guesses.map((guess) =>
    guess.correct
      ? '🟩'
      : guess.sharedNodeId === 'world-languages'
        ? '⬜'
        : target.lineage.indexOf(guess.sharedNodeId) >= 2
          ? '🟨'
          : '🟦',
  );
  return [
    `Encore Parlance ${date} (${state.puzzle.difficulty})`,
    `${result}/${state.puzzle.maxGuesses} | ${state.hints.length} hints`,
    marks.join(''),
    'https://encore.casa/parlance',
  ].join('\n');
}
