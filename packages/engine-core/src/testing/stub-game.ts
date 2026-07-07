import { gradeFromSolveTrace } from '../difficulty/grade.js';
import type {
  GameModule,
  GenerateOptions,
  Generated,
  GenerationStrategy,
  Hint,
  MoveResult,
} from '../game/types.js';
import { makeUnique } from '../uniqueness/make-unique.js';

export interface StubPuzzle {
  readonly min: number;
  readonly max: number;
  readonly excluded: readonly number[];
}

export interface StubSolution {
  readonly value: number;
}

export interface StubMove {
  readonly guess: number;
}

export interface StubPlayState {
  readonly puzzle: StubPuzzle;
  readonly guesses: readonly number[];
  readonly solved: boolean;
}

function candidates(puzzle: StubPuzzle): number[] {
  const out: number[] = [];
  for (let n = puzzle.min; n <= puzzle.max; n++) {
    if (!puzzle.excluded.includes(n)) out.push(n);
  }
  return out;
}

function solvePuzzle(puzzle: StubPuzzle, cap = Number.POSITIVE_INFINITY): StubSolution[] {
  return candidates(puzzle)
    .slice(0, cap)
    .map((value) => ({ value }));
}

export const stubStrategy: GenerationStrategy<StubPuzzle, StubSolution> = {
  buildFullSolution(rng, opts) {
    const span = opts.difficulty === 'easy' ? 8 : opts.difficulty === 'medium' ? 12 : 16;
    const min = 1;
    const max = min + span - 1;
    return { value: rng.int(min, max) };
  },
  deriveClues(solution, rng) {
    const min = 1;
    const max = solution.value + rng.int(4, 8);
    const excluded: number[] = [];
    for (let n = min; n <= max; n++) {
      if (n !== solution.value && rng.next() < 0.45) excluded.push(n);
    }
    return { min, max, excluded };
  },
  addConstraint(puzzle, solutions) {
    for (let i = solutions.length - 1; i >= 0; i--) {
      const value = solutions[i]!.value;
      if (!puzzle.excluded.includes(value)) {
        return { ...puzzle, excluded: [...puzzle.excluded, value] };
      }
    }
    return puzzle;
  },
};

export const stubGameModule: GameModule<StubPuzzle, StubSolution, StubMove, StubPlayState> = {
  id: 'stub',
  displayName: 'Stub',
  generatorVersion: 1,
  difficulties: ['easy', 'medium', 'hard'],

  generate(opts: GenerateOptions): Generated<StubPuzzle, StubSolution> {
    return makeUnique(stubGameModule, stubStrategy, opts);
  },

  solve(puzzle, cap) {
    return solvePuzzle(puzzle, cap);
  },

  isUnique(puzzle) {
    return solvePuzzle(puzzle, 2).length === 1;
  },

  gradeDifficulty(puzzle) {
    const remaining = candidates(puzzle).length;
    return gradeFromSolveTrace({
      forcedSteps: puzzle.excluded.length,
      backtrackDepth: Math.max(0, remaining - 2),
      branchingFactor: remaining,
    });
  },

  init(puzzle) {
    return { puzzle, guesses: [], solved: false };
  },

  applyMove(state, move): MoveResult<StubPlayState> {
    const guesses = [...state.guesses, move.guess];
    const valid = candidates(state.puzzle).includes(move.guess);
    const solution = solvePuzzle(state.puzzle, 1)[0]?.value;
    const solved = valid && move.guess === solution;
    return {
      state: { ...state, guesses, solved },
      valid,
      solved,
    };
  },

  isSolved(state) {
    return state.solved;
  },

  hint(state): Hint<StubMove> | null {
    const answer = solvePuzzle(state.puzzle, 1)[0]?.value;
    if (answer === undefined) return null;
    return { move: { guess: answer }, reason: 'Unique solution' };
  },

  encode(puzzle) {
    return btoa(JSON.stringify(puzzle));
  },

  decode(encoded) {
    return JSON.parse(atob(encoded)) as StubPuzzle;
  },
};
