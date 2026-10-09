import { getTaxon } from './taxonomy.js';
import type { KinshipPlayState } from './types.js';

export function kinshipShareText(state: KinshipPlayState, day: string): string | undefined {
  if (state.status === 'playing') return undefined;
  const score = state.status === 'won' ? String(state.guesses.length) : 'X';
  const ranks = state.guesses
    .map((guess) => (guess.correct ? 'Found' : getTaxon(guess.sharedTaxonId).rank))
    .join(' > ');
  return `Encore Kinship ${score}/${state.puzzle.maxGuesses}\n${day} / ${state.puzzle.difficulty}\n${ranks || 'Gave up'}\nHints: ${state.hints.length}`;
}
