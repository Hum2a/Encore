import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import { PLANTS, comparePlants, getPlant, revealedLineage } from './taxonomy.js';
import { freezeLibraryWitness, libraryPlant, verifyLibraryWitness } from './library.js';
import {
  GENERATOR_VERSION,
  MAX_GUESSES,
  TAXONOMY_VERSION,
  type GroveMove,
  type GrovePlayState,
  type GrovePuzzle,
  type GroveSolution,
} from './types.js';

export function validatePuzzle(value: unknown): value is GrovePuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as GrovePuzzle;
  return (
    puzzle.version === GENERATOR_VERSION &&
    puzzle.taxonomyVersion === TAXONOMY_VERSION &&
    puzzle.maxGuesses === MAX_GUESSES &&
    ['easy', 'medium', 'hard'].includes(puzzle.difficulty) &&
    PLANTS.some(
      (plant) => plant.id === puzzle.targetId && plant.difficulty === puzzle.difficulty,
    )
  );
}
export function initPlay(puzzle: GrovePuzzle): GrovePlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Grove puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}
export function nextHint(state: GrovePlayState): string | null {
  if (state.status !== 'playing') return null;
  const target = getPlant(state.puzzle.targetId);
  const known = revealedLineage(state);
  return target.lineage.slice(0, -1)[known.length] ?? null;
}
export function applyMove(
  state: GrovePlayState,
  move: GroveMove,
): MoveResult<GrovePlayState> {
  const reject = (reason: string): MoveResult<GrovePlayState> => ({
    state,
    valid: false,
    solved: state.status === 'won',
    failed: state.status === 'lost',
    reason,
  });
  if (!move || typeof move !== 'object') return reject('unknown');
  if (move.type === 'reset')
    return { state: initPlay(state.puzzle), valid: true, solved: false, failed: false };
  if (state.status !== 'playing') return reject('locked');
  if (move.type === 'give-up')
    return {
      state: { ...state, status: 'lost', gaveUp: true },
      valid: true,
      solved: false,
      failed: true,
    };
  if (move.type === 'hint') {
    const id = nextHint(state);
    if (!id) return reject('no-hint');
    return { state: { ...state, hints: [...state.hints, id] }, valid: true, solved: false };
  }
  if (move.type !== 'guess') return reject('unknown');
  const curated = PLANTS.some((plant) => plant.id === move.plantId);
  if (
    !curated &&
    (!verifyLibraryWitness(move.witness) || String(move.witness.record[0]) !== move.plantId)
  )
    return reject('unknown');
  if (state.guesses.some((guess) => guess.plantId === move.plantId)) return reject('duplicate');
  const feedback = curated
    ? comparePlants(move.plantId, state.puzzle.targetId)
    : (() => {
        const plant = libraryPlant(move.witness!);
        const target = getPlant(state.puzzle.targetId);
        const shared = plant.lineage.filter((id) => target.lineage.includes(id));
        return {
          plantId: plant.id,
          sharedTaxonId: shared.at(-1)!,
          correct: false,
          witness: freezeLibraryWitness(move.witness!),
        };
      })();
  const guesses = [...state.guesses, feedback];
  const status = feedback.correct
    ? 'won'
    : guesses.length >= state.puzzle.maxGuesses
      ? 'lost'
      : 'playing';
  return {
    state: { ...state, guesses, status },
    valid: true,
    solved: status === 'won',
    failed: status === 'lost',
  };
}
export function encode(puzzle: GrovePuzzle): string {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Grove puzzle');
  return `G${puzzle.version}|${puzzle.taxonomyVersion}|${puzzle.difficulty}|${puzzle.maxGuesses}|${puzzle.targetId}`;
}
export function decode(encoded: string): GrovePuzzle {
  const match = /^G(\d+)\|(\d+)\|(easy|medium|hard)\|(\d+)\|(\d+)$/.exec(encoded);
  if (!match) throw new Error('Invalid Grove encoding');
  const puzzle = {
    version: Number(match[1]),
    taxonomyVersion: Number(match[2]),
    difficulty: match[3] as GrovePuzzle['difficulty'],
    maxGuesses: Number(match[4]),
    targetId: match[5]!,
  };
  if (!validatePuzzle(puzzle)) throw new Error('Unsupported or invalid Grove puzzle');
  return puzzle;
}
// Validate persisted feedback against the immutable puzzle, never trust stored marks.
export function validateSavedPlay(puzzle: unknown, value: unknown): value is GrovePlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as GrovePlayState;
  if (
    !validatePuzzle(saved.puzzle) ||
    encode(saved.puzzle) !== encode(puzzle) ||
    !Array.isArray(saved.guesses) ||
    !Array.isArray(saved.hints) ||
    saved.guesses.length > MAX_GUESSES ||
    typeof saved.gaveUp !== 'boolean'
  )
    return false;
  try {
    let state = initPlay(puzzle);
    let guessIndex = 0;
    const replayGuess = (): boolean => {
      const guess = saved.guesses[guessIndex++];
      if (!guess || typeof guess !== 'object') return false;
      const result = applyMove(state, {
        type: 'guess',
        plantId: guess.plantId,
        ...(guess.witness ? { witness: guess.witness } : {}),
      });
      if (!result.valid) return false;
      const feedback = result.state.guesses[result.state.guesses.length - 1]!;
      if (feedback.sharedTaxonId !== guess.sharedTaxonId || feedback.correct !== guess.correct)
        return false;
      if (Boolean(feedback.witness) !== Boolean(guess.witness)) return false;
      state = result.state;
      return true;
    };
    // The save keeps two ordered lists. Reconstruct a valid interleaving: a hint
    // must be the next available rank, possibly after earlier guess feedback.
    const lineage = getPlant(puzzle.targetId).lineage;
    for (const id of saved.hints) {
      const depth = lineage.indexOf(id);
      if (depth <= 0 || depth >= lineage.length - 1) return false;
      while (nextHint(state) !== id) {
        const next = nextHint(state);
        if (!next || lineage.indexOf(next) > depth || guessIndex >= saved.guesses.length)
          return false;
        if (!replayGuess()) return false;
      }
      state = applyMove(state, { type: 'hint' }).state;
    }
    while (guessIndex < saved.guesses.length) if (!replayGuess()) return false;
    if (saved.gaveUp) {
      if (state.status !== 'playing') return false;
      state = applyMove(state, { type: 'give-up' }).state;
    }
    return state.status === saved.status;
  } catch {
    return false;
  }
}
export const groveGameModule: GameModule<
  GrovePuzzle,
  GroveSolution,
  GroveMove,
  GrovePlayState
> = {
  id: 'grove',
  displayName: 'Grove',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],
  generate(opts) {
    const pool = PLANTS.filter((plant) => plant.difficulty === opts.difficulty);
    const catalogue = /^grove:practice:grove-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(
      opts.seed,
    );
    if (catalogue && (catalogue[1] !== opts.difficulty || !pool[Number(catalogue[2])]))
      throw new Error('Invalid Grove catalogue token');
    const target = catalogue ? pool[Number(catalogue[2])]! : makeRng(opts.seed).pick(pool);
    const puzzle: GrovePuzzle = {
      version: GENERATOR_VERSION,
      taxonomyVersion: TAXONOMY_VERSION,
      difficulty: opts.difficulty,
      maxGuesses: MAX_GUESSES,
      targetId: target.id,
    };
    return { puzzle, solution: { plantId: target.id } };
  },
  solve(puzzle, cap = 2) {
    return cap >= 1 && validatePuzzle(puzzle) ? [{ plantId: puzzle.targetId }] : [];
  },
  isUnique(puzzle) {
    return validatePuzzle(puzzle);
  },
  gradeDifficulty(puzzle) {
    return {
      band: puzzle.difficulty,
      score: puzzle.difficulty === 'easy' ? 20 : puzzle.difficulty === 'medium' ? 50 : 80,
      trace: { forcedSteps: 1, backtrackDepth: 0, branchingFactor: 1 },
    };
  },
  init: initPlay,
  applyMove,
  isSolved: (state) => state.status === 'won',
  isFailed: (state) => state.status === 'lost',
  hint: (state) =>
    nextHint(state)
      ? {
          move: { type: 'hint' },
          reason: 'Reveal the next classification on the mystery plant branch.',
        }
      : null,
  encode,
  decode,
};
