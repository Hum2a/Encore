import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import { ANIMALS, compareAnimals, getAnimal, revealedLineage } from './taxonomy.js';
import { freezeLibraryWitness, libraryAnimal, verifyLibraryWitness } from './library.js';
import {
  GENERATOR_VERSION,
  MAX_GUESSES,
  TAXONOMY_VERSION,
  type KinshipMove,
  type KinshipPlayState,
  type KinshipPuzzle,
  type KinshipSolution,
} from './types.js';

export function validatePuzzle(value: unknown): value is KinshipPuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as KinshipPuzzle;
  return (
    puzzle.version === GENERATOR_VERSION &&
    puzzle.taxonomyVersion === TAXONOMY_VERSION &&
    puzzle.maxGuesses === MAX_GUESSES &&
    ['easy', 'medium', 'hard'].includes(puzzle.difficulty) &&
    ANIMALS.some(
      (animal) => animal.id === puzzle.targetId && animal.difficulty === puzzle.difficulty,
    )
  );
}
export function initPlay(puzzle: KinshipPuzzle): KinshipPlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Kinship puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}
export function nextHint(state: KinshipPlayState): string | null {
  if (state.status !== 'playing') return null;
  const target = getAnimal(state.puzzle.targetId);
  const known = revealedLineage(state);
  return target.lineage.slice(0, -1)[known.length] ?? null;
}
export function applyMove(
  state: KinshipPlayState,
  move: KinshipMove,
): MoveResult<KinshipPlayState> {
  const reject = (reason: string): MoveResult<KinshipPlayState> => ({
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
  const curated = ANIMALS.some((animal) => animal.id === move.animalId);
  if (
    !curated &&
    (!verifyLibraryWitness(move.witness) || String(move.witness.record[0]) !== move.animalId)
  )
    return reject('unknown');
  if (state.guesses.some((guess) => guess.animalId === move.animalId)) return reject('duplicate');
  const feedback = curated
    ? compareAnimals(move.animalId, state.puzzle.targetId)
    : (() => {
        const animal = libraryAnimal(move.witness!);
        const target = getAnimal(state.puzzle.targetId);
        const shared = animal.lineage.filter((id) => target.lineage.includes(id));
        return {
          animalId: animal.id,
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
export function encode(puzzle: KinshipPuzzle): string {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Kinship puzzle');
  return `K${puzzle.version}|${puzzle.taxonomyVersion}|${puzzle.difficulty}|${puzzle.maxGuesses}|${puzzle.targetId}`;
}
export function decode(encoded: string): KinshipPuzzle {
  const match = /^K(\d+)\|(\d+)\|(easy|medium|hard)\|(\d+)\|(\d+)$/.exec(encoded);
  if (!match) throw new Error('Invalid Kinship encoding');
  const puzzle = {
    version: Number(match[1]),
    taxonomyVersion: Number(match[2]),
    difficulty: match[3] as KinshipPuzzle['difficulty'],
    maxGuesses: Number(match[4]),
    targetId: match[5]!,
  };
  if (!validatePuzzle(puzzle)) throw new Error('Unsupported or invalid Kinship puzzle');
  return puzzle;
}
// Validate persisted feedback against the immutable puzzle, never trust stored marks.
export function validateSavedPlay(puzzle: unknown, value: unknown): value is KinshipPlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as KinshipPlayState;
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
        animalId: guess.animalId,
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
    const lineage = getAnimal(puzzle.targetId).lineage;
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
export const kinshipGameModule: GameModule<
  KinshipPuzzle,
  KinshipSolution,
  KinshipMove,
  KinshipPlayState
> = {
  id: 'kinship',
  displayName: 'Kinship',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],
  generate(opts) {
    const pool = ANIMALS.filter((animal) => animal.difficulty === opts.difficulty);
    const catalogue = /^kinship:practice:kinship-cat-v1-(easy|medium|hard)-(\d{4})$/.exec(
      opts.seed,
    );
    if (catalogue && (catalogue[1] !== opts.difficulty || !pool[Number(catalogue[2])]))
      throw new Error('Invalid Kinship catalogue token');
    const target = catalogue ? pool[Number(catalogue[2])]! : makeRng(opts.seed).pick(pool);
    const puzzle: KinshipPuzzle = {
      version: GENERATOR_VERSION,
      taxonomyVersion: TAXONOMY_VERSION,
      difficulty: opts.difficulty,
      maxGuesses: MAX_GUESSES,
      targetId: target.id,
    };
    return { puzzle, solution: { animalId: target.id } };
  },
  solve(puzzle, cap = 2) {
    return cap >= 1 && validatePuzzle(puzzle) ? [{ animalId: puzzle.targetId }] : [];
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
          reason: 'Reveal the next classification on the mystery animal branch.',
        }
      : null,
  encode,
  decode,
};
