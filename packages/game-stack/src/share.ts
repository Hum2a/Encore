import { getTechnology } from './taxonomy.js';
import type { StackPlayState } from './types.js';

export function stackShareText(state: StackPlayState, date: string): string {
  const result =
    state.status === 'won' ? String(state.guesses.length) : state.status === 'lost' ? 'X' : '?';
  const target = getTechnology(state.puzzle.targetId);
  const marks = state.guesses.map((guess) =>
    guess.correct
      ? '🟩'
      : guess.sharedNodeId === 'software'
        ? '⬜'
        : target.lineage.indexOf(guess.sharedNodeId) >= 2
          ? '🟨'
          : '🟦',
  );
  return [
    `Encore Stack ${date} (${state.puzzle.difficulty})`,
    `${result}/${state.puzzle.maxGuesses} | ${state.hints.length} hints`,
    marks.join(''),
    'https://encore.casa/stack',
  ].join('\n');
}
