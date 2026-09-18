import type { Rng } from '../rng/make-rng.js';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GenerateOptions {
  readonly seed: string;
  readonly difficulty: Difficulty;
  readonly date?: string;
}

export interface Generated<Puzzle, Solution> {
  readonly puzzle: Puzzle;
  readonly solution: Solution;
}

export interface MoveResult<PlayState> {
  readonly state: PlayState;
  readonly valid: boolean;
  readonly solved: boolean;
  /** True when the player has no remaining legal path to a win (e.g. last miss). */
  readonly failed?: boolean;
  /** Optional machine-readable reject reason (e.g. Stitch `walled` / `revisit`). */
  readonly reason?: string;
}

export interface Hint<Move = unknown> {
  readonly move: Move;
  readonly reason: string;
}

export interface SolveTrace {
  readonly forcedSteps: number;
  readonly backtrackDepth: number;
  readonly branchingFactor: number;
}

export interface DifficultyScore {
  readonly score: number;
  readonly band: Difficulty;
  readonly trace: SolveTrace;
}

/**
 * Core game contract — every Encore game implements this interface.
 */
export interface GameModule<Puzzle, Solution, Move, PlayState> {
  readonly id: string;
  readonly displayName: string;
  readonly generatorVersion: number;
  readonly difficulties: readonly Difficulty[];

  generate(opts: GenerateOptions): Generated<Puzzle, Solution>;
  solve(puzzle: Puzzle, cap?: number): Solution[];
  isUnique(puzzle: Puzzle): boolean;
  gradeDifficulty(puzzle: Puzzle): DifficultyScore;

  init(puzzle: Puzzle): PlayState;
  applyMove(state: PlayState, move: Move): MoveResult<PlayState>;
  isSolved(state: PlayState): boolean;
  /** Optional lose check. Absent means the game cannot fail (grid-logic default). */
  isFailed?(state: PlayState): boolean;
  hint(state: PlayState): Hint<Move> | null;

  encode(puzzle: Puzzle): string;
  decode(encoded: string): Puzzle;
}

/**
 * Strategy hooks for the shared uniqueness harness.
 */
export interface GenerationStrategy<Puzzle, Solution> {
  buildFullSolution(rng: Rng, opts: GenerateOptions): Solution;
  deriveClues(solution: Solution, rng: Rng): Puzzle;
  addConstraint(puzzle: Puzzle, solutions: Solution[]): Puzzle;
}

export type AnyGameModule = GameModule<unknown, unknown, unknown, unknown>;
