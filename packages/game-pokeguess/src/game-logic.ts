import type {
  PokeGuessPuzzle,
  PokeGuessPlayState,
  PokeGuessMove,
  PokeGuessSolution,
  GuessFeedback,
} from './types.js';
import { GENERATOR_VERSION, getSpeciesById, normalizeToBase, getEvolutionStage } from './data.js';

export function validatePuzzle(value: unknown): value is PokeGuessPuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as PokeGuessPuzzle;
  if (puzzle.generatorVersion !== GENERATOR_VERSION) return false;
  if (typeof puzzle.seed !== 'string' || puzzle.seed.length === 0) return false;
  if (typeof puzzle.targetSpeciesId !== 'string') return false;
  const target = getSpeciesById(puzzle.targetSpeciesId);
  if (!target || target.forme) return false;
  return true;
}

/**
 * Initialize a new play state for a puzzle
 */
export function init(puzzle: PokeGuessPuzzle): PokeGuessPlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid PokéGuess puzzle');
  return {
    puzzle,
    guesses: [],
    won: false,
  };
}

export function validateSavedPlay(puzzle: unknown, value: unknown): value is PokeGuessPlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as PokeGuessPlayState;
  if (!validatePuzzle(saved.puzzle)) return false;
  if (saved.puzzle.targetSpeciesId !== puzzle.targetSpeciesId) return false;
  if (saved.puzzle.seed !== puzzle.seed) return false;
  if (!Array.isArray(saved.guesses) || typeof saved.won !== 'boolean') return false;
  try {
    let state = init(puzzle);
    for (const guess of saved.guesses) {
      if (typeof guess !== 'string') return false;
      const result = applyMove(state, { type: 'guess', speciesId: guess });
      if (!result.valid) return false;
      state = result.state;
    }
    return state.won === saved.won && state.guesses.length === saved.guesses.length;
  } catch {
    return false;
  }
}

/**
 * Apply a guess move to the play state
 */
export function applyMove(
  state: PokeGuessPlayState,
  move: PokeGuessMove,
): { state: PokeGuessPlayState; valid: boolean; solved: boolean; reason?: string } {
  if (state.won) {
    return { state, valid: false, solved: true, reason: 'locked' };
  }

  if (!move || move.type !== 'guess' || typeof move.speciesId !== 'string') {
    return { state, valid: false, solved: false, reason: 'unknown' };
  }

  const guessed = getSpeciesById(move.speciesId);
  if (!guessed) {
    return { state, valid: false, solved: false, reason: 'unknown' };
  }

  const normalizedGuess = normalizeToBase(guessed.id);
  const normalizedTarget = normalizeToBase(state.puzzle.targetSpeciesId);

  if (state.guesses.some((g) => normalizeToBase(g) === normalizedGuess)) {
    return { state, valid: false, solved: false, reason: 'duplicate' };
  }

  const won = normalizedGuess === normalizedTarget;

  const newState: PokeGuessPlayState = {
    puzzle: state.puzzle,
    guesses: [...state.guesses, guessed.id],
    won,
  };

  return {
    state: newState,
    valid: true,
    solved: won,
  };
}

/**
 * Check if the puzzle is solved
 */
export function isSolved(state: PokeGuessPlayState): boolean {
  return state.won;
}

/**
 * Get feedback for all guesses made so far
 */
export function getFeedback(puzzle: PokeGuessPuzzle, state: PokeGuessPlayState): GuessFeedback[] {
  const targetSpecies = getSpeciesById(puzzle.targetSpeciesId);
  if (!targetSpecies) return [];

  const targetGen = targetSpecies.gen;
  const targetTypes = [...targetSpecies.types];
  const targetColor = targetSpecies.color;
  const targetEvoStage = getEvolutionStage(targetSpecies);

  return state.guesses.map((guessId): GuessFeedback => {
    const guessSpecies = getSpeciesById(guessId);
    if (!guessSpecies) {
      return {
        speciesId: guessId,
        name: guessId,
        correct: false,
        generation: 0,
        types: ['Unknown'],
        color: 'Unknown',
        evolutionStage: 0,
        matches: {
          generation: false,
          types: false,
          color: false,
          evolutionStage: false,
        },
      };
    }

    const guessGen = guessSpecies.gen;
    const guessTypes = [...guessSpecies.types];
    const guessColor = guessSpecies.color;
    const guessEvoStage = getEvolutionStage(guessSpecies);

    const normalizedGuess = normalizeToBase(guessId);
    const normalizedTarget = normalizeToBase(puzzle.targetSpeciesId);
    const correct = normalizedGuess === normalizedTarget;

    const generationMatch = guessGen === targetGen;
    const typesMatch =
      guessTypes.length === targetTypes.length && guessTypes.every((t) => targetTypes.includes(t));
    const colorMatch = guessColor === targetColor;
    const evoStageMatch = guessEvoStage === targetEvoStage;

    return {
      speciesId: guessSpecies.id,
      name: guessSpecies.name,
      correct,
      generation: guessGen,
      types: guessTypes as [string] | [string, string],
      color: guessColor,
      evolutionStage: guessEvoStage,
      matches: {
        generation: generationMatch,
        types: typesMatch,
        color: colorMatch,
        evolutionStage: evoStageMatch,
      },
    };
  });
}

/**
 * Solve the puzzle (for verification/testing)
 */
export function solve(puzzle: PokeGuessPuzzle): PokeGuessSolution[] {
  return [
    {
      targetSpeciesId: puzzle.targetSpeciesId,
    },
  ];
}
