import { getFeedback } from './game-logic.js';
import { getSpeciesById } from './data.js';
import type { GuessFeedback, PokeGuessPlayState } from './types.js';

function attributeRow(feedback: GuessFeedback): string {
  const bits = [
    feedback.matches.generation,
    feedback.matches.types,
    feedback.matches.color,
    feedback.matches.evolutionStage,
  ];
  return bits.map((ok) => (ok ? '+' : '-')).join(' ');
}

/**
 * Spoiler-free share card: guess count and Gen/Type/Color/Evo match marks.
 * Never includes the target name or any guessed species names.
 */
export function pokeguessShareText(state: PokeGuessPlayState, day: string): string | undefined {
  if (!state.won) return undefined;
  const feedback = getFeedback(state.puzzle, state);
  const rows = feedback.map(attributeRow);
  const count = state.guesses.length;
  const lines = [
    `Encore Guess that Pokémon ${count} guess${count === 1 ? '' : 'es'}`,
    day,
    '',
    'Gen Type Color Evo',
    ...rows,
  ];
  return lines.join('\n');
}

/** True when share copy names a species (target or a guess). */
export function shareContainsSpeciesName(text: string, state: PokeGuessPlayState): boolean {
  const names = [
    getSpeciesById(state.puzzle.targetSpeciesId)?.name,
    ...state.guesses.map((id) => getSpeciesById(id)?.name),
  ].filter((name): name is string => Boolean(name));
  const lower = text.toLowerCase();
  return names.some((name) => lower.includes(name.toLowerCase()));
}
