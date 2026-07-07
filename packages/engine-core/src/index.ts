/** Framework-free puzzle engine core. */

export { cyrb53 } from './rng/cyrb53.js';
export { mulberry32 } from './rng/mulberry32.js';
export { makeRng, type Rng } from './rng/make-rng.js';
export { dailySeed, practiceSeed, retrySeed } from './rng/seeds.js';

export {
  createGrid,
  setCell,
  getCell,
  neighbors4,
  serializeGrid,
  deserializeGrid,
  type Grid,
  type GridCell,
  type CellKind,
  type CellCoord,
} from './grid/grid.js';

export type {
  Difficulty,
  GenerateOptions,
  Generated,
  MoveResult,
  Hint,
  SolveTrace,
  DifficultyScore,
  GameModule,
  GenerationStrategy,
  AnyGameModule,
} from './game/types.js';

export { registerGame, getGame, listGames, clearGames } from './game/registry.js';
export { makeUnique, type MakeUniqueOptions } from './uniqueness/make-unique.js';
export { gradeFromSolveTrace } from './difficulty/grade.js';
export { assertUnique, assertDeterministic, goldenSnapshot } from './testing/test-kit.js';
export {
  stubGameModule,
  stubStrategy,
  type StubPuzzle,
  type StubSolution,
  type StubMove,
  type StubPlayState,
} from './testing/stub-game.js';
