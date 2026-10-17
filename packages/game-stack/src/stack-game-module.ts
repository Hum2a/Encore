import { makeRng, type GameModule, type MoveResult } from '@encore/engine-core';
import {
  TECHNOLOGIES,
  compareTechnologies,
  getTechnology,
  parseStackCatalogueToken,
  revealedLineage,
} from './taxonomy.js';
import {
  CONTENT_VERSION,
  GENERATOR_VERSION,
  MAX_GUESSES,
  type StackMove,
  type StackPlayState,
  type StackPuzzle,
  type StackSolution,
} from './types.js';

export function validatePuzzle(value: unknown): value is StackPuzzle {
  if (!value || typeof value !== 'object') return false;
  const p = value as StackPuzzle;
  return (
    p.version === GENERATOR_VERSION &&
    p.contentVersion === CONTENT_VERSION &&
    p.maxGuesses === MAX_GUESSES &&
    ['easy', 'medium', 'hard'].includes(p.difficulty) &&
    TECHNOLOGIES.some((item) => item.id === p.targetId && item.difficulty === p.difficulty)
  );
}
export function initPlay(puzzle: StackPuzzle): StackPlayState {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Stack puzzle');
  return { puzzle, guesses: [], hints: [], status: 'playing', gaveUp: false };
}
export function nextHint(state: StackPlayState): string | null {
  if (state.status !== 'playing') return null;
  return (
    getTechnology(state.puzzle.targetId).lineage.slice(0, -1)[revealedLineage(state).length] ?? null
  );
}
export function applyMove(state: StackPlayState, move: StackMove): MoveResult<StackPlayState> {
  const reject = (reason: string): MoveResult<StackPlayState> => ({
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
  if (move.type !== 'guess' || !TECHNOLOGIES.some((item) => item.id === move.technologyId))
    return reject('unknown');
  if (state.guesses.some((guess) => guess.technologyId === move.technologyId))
    return reject('duplicate');
  const feedback = compareTechnologies(move.technologyId, state.puzzle.targetId);
  const guesses = [...state.guesses, feedback];
  const status = feedback.correct ? 'won' : guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
  return {
    state: { ...state, guesses, status },
    valid: true,
    solved: status === 'won',
    failed: status === 'lost',
  };
}
export function encode(puzzle: StackPuzzle): string {
  if (!validatePuzzle(puzzle)) throw new Error('Invalid Stack puzzle');
  return `S${puzzle.version}|${puzzle.contentVersion}|${puzzle.difficulty}|${puzzle.maxGuesses}|${puzzle.targetId}`;
}
export function decode(encoded: string): StackPuzzle {
  const match = /^S(\d+)\|(\d+)\|(easy|medium|hard)\|(\d+)\|([a-z0-9-]+)$/.exec(encoded);
  if (!match) throw new Error('Invalid Stack encoding');
  const puzzle = {
    version: Number(match[1]),
    contentVersion: Number(match[2]),
    difficulty: match[3] as StackPuzzle['difficulty'],
    maxGuesses: Number(match[4]),
    targetId: match[5]!,
  };
  if (!validatePuzzle(puzzle)) throw new Error('Unsupported or invalid Stack puzzle');
  return puzzle;
}
// Rebuild feedback from valid moves, including a possible interleaving of hints.
export function validateSavedPlay(puzzle: unknown, value: unknown): value is StackPlayState {
  if (!validatePuzzle(puzzle) || !value || typeof value !== 'object') return false;
  const saved = value as StackPlayState;
  if (
    !validatePuzzle(saved.puzzle) ||
    encode(saved.puzzle) !== encode(puzzle) ||
    !Array.isArray(saved.guesses) ||
    !Array.isArray(saved.hints) ||
    saved.guesses.length > MAX_GUESSES ||
    saved.hints.length > getTechnology(puzzle.targetId).lineage.length ||
    typeof saved.gaveUp !== 'boolean'
  )
    return false;
  try {
    let state = initPlay(puzzle);
    let index = 0;
    const replayGuess = () => {
      const guess = saved.guesses[index++];
      if (!guess || typeof guess !== 'object') return false;
      const result = applyMove(state, { type: 'guess', technologyId: guess.technologyId });
      if (!result.valid) return false;
      const feedback = result.state.guesses.at(-1)!;
      if (feedback.correct !== guess.correct || feedback.sharedNodeId !== guess.sharedNodeId)
        return false;
      state = result.state;
      return true;
    };
    const lineage = getTechnology(puzzle.targetId).lineage;
    for (const id of saved.hints) {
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
export const stackGameModule: GameModule<StackPuzzle, StackSolution, StackMove, StackPlayState> = {
  id: 'stack',
  displayName: 'Stack',
  generatorVersion: GENERATOR_VERSION,
  difficulties: ['easy', 'medium', 'hard'],
  generate(opts) {
    if (!['easy', 'medium', 'hard'].includes(opts.difficulty))
      throw new Error('Invalid Stack difficulty');
    const pool = TECHNOLOGIES.filter((item) => item.difficulty === opts.difficulty);
    const prefix = 'stack:practice:stack-cat-';
    const token = opts.seed.startsWith('stack:practice:')
      ? opts.seed.slice('stack:practice:'.length)
      : '';
    const catalogue = parseStackCatalogueToken(token);
    if (opts.seed.startsWith(prefix) && (!catalogue || catalogue.difficulty !== opts.difficulty))
      throw new Error('Invalid Stack catalogue token');
    const target = catalogue ? pool[catalogue.index]! : makeRng(opts.seed).pick(pool);
    const puzzle: StackPuzzle = {
      version: GENERATOR_VERSION,
      contentVersion: CONTENT_VERSION,
      difficulty: opts.difficulty,
      maxGuesses: MAX_GUESSES,
      targetId: target.id,
    };
    return { puzzle, solution: { technologyId: target.id } };
  },
  solve: (puzzle, cap = 2) =>
    cap >= 1 && validatePuzzle(puzzle) ? [{ technologyId: puzzle.targetId }] : [],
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
      ? { move: { type: 'hint' }, reason: 'Reveal the next branch on the mystery technology path.' }
      : null,
  encode,
  decode,
};
