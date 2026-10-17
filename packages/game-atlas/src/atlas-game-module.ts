import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import { answerPoolForScope, countryInScope, getCountry, hasCountry } from './countries.js';
import { distanceKm, proximity01 } from './distance.js';
import {
  ATLAS_CONTINENT_GAMES,
  ATLAS_SCOPE,
  CATALOGUE_VERSION,
  GENERATOR_VERSION,
  type AtlasMove,
  type AtlasPlayState,
  type AtlasPuzzle,
  type AtlasScope,
  type AtlasSolution,
  type GuessFeedback,
} from './types.js';

function isKnownScope(scope: string): scope is AtlasScope {
  return scope === ATLAS_SCOPE || ATLAS_CONTINENT_GAMES.some((game) => game.scope === scope);
}

export function validatePuzzle(value: unknown): value is AtlasPuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as AtlasPuzzle;
  return (
    puzzle.version === GENERATOR_VERSION &&
    puzzle.catalogueVersion === CATALOGUE_VERSION &&
    typeof puzzle.scope === 'string' &&
    isKnownScope(puzzle.scope) &&
    puzzle.difficulty === 'medium' &&
    typeof puzzle.targetId === 'string' &&
    answerPoolForScope(puzzle.scope).some((c) => c.id === puzzle.targetId)
  );
}

export function initPlay(puzzle: AtlasPuzzle): AtlasPlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Atlas puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}

export function nextHint(state: AtlasPlayState): string | null {
  if (state.status !== 'playing') return null;
  if (state.puzzle.scope !== ATLAS_SCOPE) return null;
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
  if (!countryInScope(move.countryId, state.puzzle.scope)) return reject('out-of-scope');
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

function formatPuzzle(puzzle: AtlasPuzzle): string {
  return `A${puzzle.version}|${puzzle.catalogueVersion}|${puzzle.difficulty}|${puzzle.scope}|${puzzle.targetId}`;
}

function parseEncoded(encoded: string): AtlasPuzzle {
  const match = /^A(\d+)\|(\d+)\|(medium)\|([\w-]+)\|([A-Z]{2})$/.exec(encoded);
  if (!match) throw new Error('Invalid Atlas encoding');
  return {
    version: Number(match[1]),
    catalogueVersion: Number(match[2]),
    difficulty: 'medium',
    scope: match[4] as AtlasPuzzle['scope'],
    targetId: match[5]!,
  };
}

export interface AtlasModuleSpec {
  readonly id: string;
  readonly displayName: string;
  readonly scope: AtlasScope;
  /** Practice catalogue token stem, before the four-digit index. */
  readonly cataloguePrefix: string;
}

export function createAtlasModule(
  spec: AtlasModuleSpec,
): GameModule<AtlasPuzzle, AtlasSolution, AtlasMove, AtlasPlayState> {
  const catalogueRe = new RegExp(
    `^${spec.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:practice:${spec.cataloguePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d{4})$`,
  );
  const accepts = (puzzle: AtlasPuzzle) => validatePuzzle(puzzle) && puzzle.scope === spec.scope;

  return {
    id: spec.id,
    displayName: spec.displayName,
    generatorVersion: GENERATOR_VERSION,
    difficulties: ['medium'],
    generate(opts) {
      if (opts.difficulty !== 'medium') {
        throw new Error('Atlas v1 only supports medium difficulty');
      }
      const pool = answerPoolForScope(spec.scope);
      const catalogue = catalogueRe.exec(opts.seed);
      const target = catalogue ? pool[Number(catalogue[1])] : makeRng(opts.seed).pick([...pool]);
      if (!target) throw new Error('Invalid Atlas catalogue token');
      const puzzle: AtlasPuzzle = {
        version: GENERATOR_VERSION,
        catalogueVersion: CATALOGUE_VERSION,
        difficulty: 'medium',
        scope: spec.scope,
        targetId: target.id,
      };
      return { puzzle, solution: { countryId: target.id } };
    },
    solve(puzzle, cap = 2) {
      return cap >= 1 && accepts(puzzle) ? [{ countryId: puzzle.targetId }] : [];
    },
    isUnique(puzzle) {
      return accepts(puzzle);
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
    encode(puzzle) {
      if (!accepts(puzzle)) throw new Error('Invalid Atlas puzzle');
      return formatPuzzle(puzzle);
    },
    decode(encoded) {
      const puzzle = parseEncoded(encoded);
      if (!accepts(puzzle)) throw new Error('Unsupported or invalid Atlas puzzle');
      return puzzle;
    },
  };
}

export const atlasGameModule = createAtlasModule({
  id: 'atlas',
  displayName: 'Atlas',
  scope: ATLAS_SCOPE,
  cataloguePrefix: 'atlas-cat-v1-medium',
});

export const ATLAS_MODULES: Record<
  string,
  GameModule<AtlasPuzzle, AtlasSolution, AtlasMove, AtlasPlayState>
> = {
  atlas: atlasGameModule,
  ...Object.fromEntries(
    ATLAS_CONTINENT_GAMES.map((game) => [
      game.id,
      createAtlasModule({
        id: game.id,
        displayName: game.displayName,
        scope: game.scope,
        cataloguePrefix: `${game.scope}-cat-v1-medium`,
      }),
    ]),
  ),
};

export function encode(puzzle: AtlasPuzzle): string {
  return atlasGameModule.encode(puzzle);
}

export function decode(encoded: string): AtlasPuzzle {
  return atlasGameModule.decode(encoded);
}

export function validateSavedPlay(puzzle: unknown, value: unknown): value is AtlasPlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as AtlasPlayState;
  if (
    !validatePuzzle(saved.puzzle) ||
    formatPuzzle(saved.puzzle) !== formatPuzzle(puzzle) ||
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
