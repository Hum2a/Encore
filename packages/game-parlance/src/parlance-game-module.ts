import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import {
  LANGUAGES,
  compareLanguages,
  getLanguage,
  parseParlanceCatalogueToken,
  revealedLineage,
} from './taxonomy.js';
import {
  CONTENT_VERSION,
  GENERATOR_VERSION,
  MAX_GUESSES,
  ISOLATE_HINT,
  type ParlanceMove,
  type ParlancePlayState,
  type ParlancePuzzle,
  type ParlanceSolution,
} from './types.js';

export function validatePuzzle(value: unknown): value is ParlancePuzzle {
  if (!value || typeof value !== 'object') return false;
  const p = value as ParlancePuzzle;
  return (
    p.version === GENERATOR_VERSION &&
    p.contentVersion === CONTENT_VERSION &&
    p.maxGuesses === MAX_GUESSES &&
    ['easy', 'medium', 'hard'].includes(p.difficulty) &&
    LANGUAGES.some((item) => item.id === p.targetId && item.difficulty === p.difficulty)
  );
}
export function initPlay(puzzle: ParlancePuzzle): ParlancePlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Parlance puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}
export function nextHint(state: ParlancePlayState): string | null {
  if (state.status !== 'playing') return null;
  if (getLanguage(state.puzzle.targetId).isolate)
    return state.hints.includes(ISOLATE_HINT) ? null : ISOLATE_HINT;
  return (
    getLanguage(state.puzzle.targetId).lineage.slice(0, -1)[revealedLineage(state).length] ?? null
  );
}
export function applyMove(
  state: ParlancePlayState,
  move: ParlanceMove,
): MoveResult<ParlancePlayState> {
  const reject = (reason: string): MoveResult<ParlancePlayState> => ({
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
    return id
      ? { state: { ...state, hints: [...state.hints, id] }, valid: true, solved: false }
      : reject('no-hint');
  }
  if (move.type !== 'guess' || !LANGUAGES.some((item) => item.id === move.languageId))
    return reject('unknown');
  if (state.guesses.some((guess) => guess.languageId === move.languageId))
    return reject('duplicate');
  const feedback = compareLanguages(move.languageId, state.puzzle.targetId);
  const guesses = [...state.guesses, feedback];
  const status = feedback.correct ? 'won' : guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
  return {
    state: { ...state, guesses, status },
    valid: true,
    solved: status === 'won',
    failed: status === 'lost',
  };
}
export function encode(puzzle: ParlancePuzzle): string {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Parlance puzzle');
  return `P${puzzle.version}|${puzzle.contentVersion}|${puzzle.difficulty}|${puzzle.maxGuesses}|${puzzle.targetId}`;
}
export function decode(encoded: string): ParlancePuzzle {
  const match = /^P(\d+)\|(\d+)\|(easy|medium|hard)\|(\d+)\|([a-z0-9-]+)$/.exec(encoded);
  if (!match) throw new Error('Invalid Parlance encoding');
  const puzzle = {
    version: Number(match[1]),
    contentVersion: Number(match[2]),
    difficulty: match[3] as ParlancePuzzle['difficulty'],
    maxGuesses: Number(match[4]),
    targetId: match[5]!,
  };
  if (!validatePuzzle(puzzle)) throw new Error('Unsupported or invalid Parlance puzzle');
  return puzzle;
}
// Rebuild feedback from valid moves, including a possible interleaving of hints.
export function validateSavedPlay(puzzle: unknown, value: unknown): value is ParlancePlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as ParlancePlayState;
  if (
    !validatePuzzle(saved.puzzle) ||
    encode(saved.puzzle) !== encode(puzzle) ||
    !Array.isArray(saved.guesses) ||
    !Array.isArray(saved.hints) ||
    saved.guesses.length > MAX_GUESSES ||
    saved.hints.length > getLanguage(puzzle.targetId).lineage.length ||
    typeof saved.gaveUp !== 'boolean'
  )
    return false;
  try {
    let state = initPlay(puzzle);
    let index = 0;
    const replayGuess = () => {
      const guess = saved.guesses[index++];
      if (!guess || typeof guess !== 'object') return false;
      const result = applyMove(state, { type: 'guess', languageId: guess.languageId });
      if (!result.valid) return false;
      const feedback = result.state.guesses.at(-1)!;
      if (feedback.correct !== guess.correct || feedback.sharedNodeId !== guess.sharedNodeId)
        return false;
      state = result.state;
      return true;
    };
    const lineage = getLanguage(puzzle.targetId).lineage;
    for (const id of saved.hints) {
      if (id === ISOLATE_HINT) {
        if (nextHint(state) !== ISOLATE_HINT) return false;
        state = applyMove(state, { type: 'hint' }).state;
        continue;
      }
      const depth = lineage.indexOf(id);
      if (depth <= 0 || depth >= lineage.length - 1) return false;
      while (nextHint(state) !== id) {
        const next = nextHint(state);
        if (
          !next ||
          lineage.indexOf(next) > depth ||
          index >= saved.guesses.length ||
          !replayGuess()
        )
          return false;
      }
      state = applyMove(state, { type: 'hint' }).state;
    }
    while (index < saved.guesses.length) if (!replayGuess()) return false;
    if (saved.gaveUp) {
      const result = applyMove(state, { type: 'give-up' });
      if (!result.valid) return false;
      state = result.state;
    }
    return state.status === saved.status;
  } catch {
    return false;
  }
}
export const parlanceGameModule: GameModule<
  ParlancePuzzle,
  ParlanceSolution,
  ParlanceMove,
  ParlancePlayState
> = {
  id: 'parlance',
  displayName: 'Parlance',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],
  generate(opts) {
    if (!['easy', 'medium', 'hard'].includes(opts.difficulty))
      throw new Error('Invalid Parlance difficulty');
    const pool = LANGUAGES.filter((item) => item.difficulty === opts.difficulty);
    const prefix = 'parlance:practice:parlance-cat-';
    const token = opts.seed.startsWith('parlance:practice:')
      ? opts.seed.slice('parlance:practice:'.length)
      : '';
    const catalogue = parseParlanceCatalogueToken(token);
    if (opts.seed.startsWith(prefix) && (!catalogue || catalogue.difficulty !== opts.difficulty))
      throw new Error('Invalid Parlance catalogue token');
    const target = catalogue ? pool[catalogue.index]! : makeRng(opts.seed).pick(pool);
    const puzzle: ParlancePuzzle = {
      version: GENERATOR_VERSION,
      contentVersion: CONTENT_VERSION,
      difficulty: opts.difficulty,
      maxGuesses: MAX_GUESSES,
      targetId: target.id,
    };
    return { puzzle, solution: { languageId: target.id } };
  },
  solve: (puzzle, cap = 2) =>
    cap >= 1 && validatePuzzle(puzzle) ? [{ languageId: puzzle.targetId }] : [],
  isUnique: validatePuzzle,
  gradeDifficulty: (puzzle) => ({
    band: puzzle.difficulty,
    score: puzzle.difficulty === 'easy' ? 20 : puzzle.difficulty === 'medium' ? 50 : 80,
    trace: { forcedSteps: 1, backtrackDepth: 0, branchingFactor: 1 },
  }),
  init: initPlay,
  applyMove,
  isSolved: (state) => state.status === 'won',
  isFailed: (state) => state.status === 'lost',
  hint: (state) =>
    nextHint(state)
      ? {
          move: { type: 'hint' },
          reason:
            nextHint(state) === ISOLATE_HINT
              ? 'Reveal that the mystery language is an isolate, without naming it.'
              : 'Reveal the next branch on the mystery language path.',
        }
      : null,
  encode,
  decode,
};
