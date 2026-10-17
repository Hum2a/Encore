import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import { ANSWER_POOL, getCountry, hasCountry } from './countries.js';
import { distanceKm, proximity01 } from './distance.js';
import {
  ATLAS_SCOPE,
  CATALOGUE_VERSION,
  GENERATOR_VERSION,
  type AtlasMove,
  type AtlasPlayState,
  type AtlasPuzzle,
  type AtlasSolution,
  type GuessFeedback,
} from './types.js';

export function validatePuzzle(value: unknown): value is AtlasPuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as AtlasPuzzle;
  return (
    puzzle.version === GENERATOR_VERSION &&
    puzzle.catalogueVersion === CATALOGUE_VERSION &&
    puzzle.scope === ATLAS_SCOPE &&
    puzzle.difficulty === 'medium' &&
    typeof puzzle.targetId === 'string' &&
    ANSWER_POOL.some((c) => c.id === puzzle.targetId)
  );
}

export function initPlay(puzzle: AtlasPuzzle): AtlasPlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Atlas puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}

export function nextHint(state: AtlasPlayState): string | null {
  if (state.status !== 'playing') return null;
  if (state.hints.length > 0) return null;
  return getCountry(state.puzzle.targetId).continent;
}

function feedbackFor(guessId: string, targetId: string): GuessFeedback {
  const correct = guessId === targetId;
  const km = correct ? 0 : distanceKm(guessId, targetId);
  return {
    countryId: guessId,
    distanceKm: km,
    proximity01: correct ? 1 : proximity01(km),
    correct,
  };
}

export function applyMove(state: AtlasPlayState, move: AtlasMove): MoveResult<AtlasPlayState> {
  const reject = (reason: string): MoveResult<AtlasPlayState> => ({
    state,
    valid: false,
    solved: state.status === 'won',
    failed: state.status === 'lost',
    reason,
  });
  if (!move || typeof move !== 'object') return reject('unknown');
  if (move.type === 'reset') {
    return { state: initPlay(state.puzzle), valid: true, solved: false, failed: false };
  }
  if (state.status !== 'playing') return reject('locked');
  if (move.type === 'give-up') {
    return {
      state: { ...state, status: 'lost', gaveUp: true },
      valid: true,
      solved: false,
      failed: true,
    };
  }
  if (move.type === 'hint') {
    const continent = nextHint(state);
    if (!continent) return reject('no-hint');
    return {
      state: { ...state, hints: [...state.hints, continent] },
      valid: true,
      solved: false,
    };
  }
  if (move.type !== 'guess') return reject('unknown');
  if (!hasCountry(move.countryId)) return reject('unknown');
  if (state.guesses.some((g) => g.countryId === move.countryId)) return reject('duplicate');

  const feedback = feedbackFor(move.countryId, state.puzzle.targetId);
  const guesses = [...state.guesses, feedback];
  const status = feedback.correct ? 'won' : 'playing';
  return {
    state: { ...state, guesses, status },
    valid: true,
    solved: status === 'won',
    failed: false,
  };
}

export function encode(puzzle: AtlasPuzzle): string {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Atlas puzzle');
  return `A${puzzle.version}|${puzzle.catalogueVersion}|${puzzle.difficulty}|${puzzle.scope}|${puzzle.targetId}`;
}

export function decode(encoded: string): AtlasPuzzle {
  const match = /^A(\d+)\|(\d+)\|(medium)\|([\w-]+)\|([A-Z]{2})$/.exec(encoded);
  if (!match) throw new Error('Invalid Atlas encoding');
  const puzzle: AtlasPuzzle = {
    version: Number(match[1]),
    catalogueVersion: Number(match[2]),
    difficulty: 'medium',
    scope: match[4] as AtlasPuzzle['scope'],
    targetId: match[5]!,
  };
  if (puzzle.scope !== ATLAS_SCOPE || !validatePuzzle(puzzle)) {
    throw new Error('Unsupported or invalid Atlas puzzle');
  }
  return puzzle;
}

export function validateSavedPlay(puzzle: unknown, value: unknown): value is AtlasPlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as AtlasPlayState;
  if (
    !validatePuzzle(saved.puzzle) ||
    encode(saved.puzzle) !== encode(puzzle) ||
    !Array.isArray(saved.guesses) ||
    !Array.isArray(saved.hints) ||
    typeof saved.gaveUp !== 'boolean' ||
    !['playing', 'won', 'lost'].includes(saved.status)
  ) {
    return false;
  }
  try {
    let state = initPlay(puzzle);
    let guessIndex = 0;
    const replayGuess = (): boolean => {
      const guess = saved.guesses[guessIndex++];
      if (!guess || typeof guess !== 'object') return false;
      const result = applyMove(state, { type: 'guess', countryId: guess.countryId });
      if (!result.valid) return false;
      const feedback = result.state.guesses[result.state.guesses.length - 1]!;
      if (
        feedback.distanceKm !== guess.distanceKm ||
        feedback.proximity01 !== guess.proximity01 ||
        feedback.correct !== guess.correct
      ) {
        return false;
      }
      state = result.state;
      return true;
    };
    for (const hint of saved.hints) {
      while (nextHint(state) !== hint) {
        if (guessIndex >= saved.guesses.length) return false;
        if (!replayGuess()) return false;
      }
      const result = applyMove(state, { type: 'hint' });
      if (!result.valid) return false;
      state = result.state;
    }
    while (guessIndex < saved.guesses.length) {
      if (!replayGuess()) return false;
    }
    if (saved.gaveUp) {
      if (state.status !== 'playing') return false;
      state = applyMove(state, { type: 'give-up' }).state;
    }
    return state.status === saved.status;
  } catch {
    return false;
  }
}

export const atlasGameModule: GameModule<
  AtlasPuzzle,
  AtlasSolution,
  AtlasMove,
  AtlasPlayState
> = {
  id: 'atlas',
  displayName: 'Atlas',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['medium'],
  generate(opts) {
    if (opts.difficulty !== 'medium') {
      throw new Error('Atlas v1 only supports medium difficulty');
    }
    const catalogue = /^atlas:practice:atlas-cat-v1-medium-(\d{4})$/.exec(opts.seed);
    if (catalogue) {
      const index = Number(catalogue[1]);
      const target = ANSWER_POOL[index];
      if (!target) throw new Error('Invalid Atlas catalogue token');
      const puzzle: AtlasPuzzle = {
        version: GENERATOR_VERSION,
        catalogueVersion: CATALOGUE_VERSION,
        difficulty: 'medium',
        scope: ATLAS_SCOPE,
        targetId: target.id,
      };
      return { puzzle, solution: { countryId: target.id } };
    }
    const target = makeRng(opts.seed).pick([...ANSWER_POOL]);
    const puzzle: AtlasPuzzle = {
      version: GENERATOR_VERSION,
      catalogueVersion: CATALOGUE_VERSION,
      difficulty: 'medium',
      scope: ATLAS_SCOPE,
      targetId: target.id,
    };
    return { puzzle, solution: { countryId: target.id } };
  },
  solve(puzzle, cap = 2) {
    return cap >= 1 && validatePuzzle(puzzle) ? [{ countryId: puzzle.targetId }] : [];
  },
  isUnique(puzzle) {
    return validatePuzzle(puzzle);
  },
  gradeDifficulty(puzzle) {
    return {
      band: puzzle.difficulty,
      score: 50,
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
          reason: 'Reveal the continent of the mystery country.',
        }
      : null,
  encode,
  decode,
};
