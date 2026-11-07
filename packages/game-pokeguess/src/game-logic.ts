import type {
  PokeGuessPuzzle,
  PokeGuessPlayState,
  PokeGuessMove,
  PokeGuessSolution,
  GuessFeedback,
} from './types.js';
import { getSpeciesById, normalizeToBase, getEvolutionStage } from './data.js';

/**
 * Initialize a new play state for a puzzle
 */
export function init(puzzle: PokeGuessPuzzle): PokeGuessPlayState {
  return {
    guesses: [],
    won: false,
  };
}

/** Stored puzzle reference for applyMove (set by module) */
let currentPuzzle: PokeGuessPuzzle | null = null;

export function setPuzzle(puzzle: PokeGuessPuzzle): void {
  currentPuzzle = puzzle;
}

/**
 * Apply a guess move to the play state
 */
export function applyMove(
  state: PokeGuessPlayState,
  move: PokeGuessMove,
): { state: PokeGuessPlayState; valid: boolean; solved: boolean } {
  if (!currentPuzzle) {
    throw new Error('Puzzle not set - call setPuzzle first');
  }
  
  const puzzle = currentPuzzle;
  if (state.won) {
    return { state, valid: false, solved: true };
  }
  
  const normalizedGuess = normalizeToBase(move.speciesId);
  const normalizedTarget = normalizeToBase(puzzle.targetSpeciesId);
  
  // Check if already guessed
  if (state.guesses.some((g) => normalizeToBase(g) === normalizedGuess)) {
    return { state, valid: false, solved: state.won };
  }
  
  const won = normalizedGuess === normalizedTarget;
  
  const newState: PokeGuessPlayState = {
    guesses: [...state.guesses, move.speciesId],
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
export function getFeedback(
  puzzle: PokeGuessPuzzle,
  state: PokeGuessPlayState,
): GuessFeedback[] {
  const targetSpecies = getSpeciesById(puzzle.targetSpeciesId);
  if (!targetSpecies) return [];
  
  const targetGen = targetSpecies.gen;
  const targetTypes = [...targetSpecies.types];
  const targetColor = targetSpecies.color;
  const targetEvoStage = getEvolutionStage(targetSpecies);
  
  return state.guesses.map((guessId): GuessFeedback => {
    const guessSpecies = getSpeciesById(guessId);
    if (!guessSpecies) {
      // Fallback for invalid guess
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
    
    // Check matches
    const generationMatch = guessGen === targetGen;
    const typesMatch =
      guessTypes.length === targetTypes.length &&
      guessTypes.every((t) => targetTypes.includes(t));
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
