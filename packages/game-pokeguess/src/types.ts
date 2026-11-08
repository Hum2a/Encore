export interface PokeGuessPuzzle {
  /** The target Pokémon to guess (base form species ID) */
  targetSpeciesId: string;
  /** Seed for deterministic generation */
  seed: string;
  /** Generator version for compatibility */
  generatorVersion: number;
}

export interface PokeGuessPlayState {
  /** Puzzle snapshot so applyMove/restore do not depend on module globals. */
  puzzle: PokeGuessPuzzle;
  /** List of guessed species IDs in order */
  guesses: string[];
  /** Whether the player won (guessed correctly) */
  won: boolean;
}

export interface PokeGuessMove {
  type: 'guess';
  /** Species ID being guessed */
  speciesId: string;
}

export interface PokeGuessSolution {
  /** The target species ID (for verification) */
  targetSpeciesId: string;
}

/** Feedback for a guess */
export interface GuessFeedback {
  speciesId: string;
  name: string;
  /** Is this the correct answer? */
  correct: boolean;
  /** Generation number */
  generation: number;
  /** Primary and secondary types */
  types: [string] | [string, string];
  /** Pokédex color */
  color: string;
  /** Evolution stage: 0=base, 1=stage1, 2=stage2 */
  evolutionStage: number;
  /** Match indicators for each attribute */
  matches: {
    generation: boolean;
    types: boolean;
    color: boolean;
    evolutionStage: boolean;
  };
}
