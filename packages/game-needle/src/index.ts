export type {
  NeedleMove,
  NeedlePlayState,
  NeedlePuzzle,
  NeedleSnapshot,
  NeedleSolution,
} from './types.js';
export { GENERATOR_VERSION, MIN_DECODE_VERSION, choiceCount, shownCount } from './types.js';
export { NEEDLE_BANK, categoriesMatching, type NeedleCategory } from './bank.js';
export { solve, isUnique, solvePuzzle } from './solver.js';
export { generatePuzzle } from './generate.js';
export { initPlay, applyMove, isSolved, hintMove } from './play.js';
export { encode, decode } from './encode.js';
export { needleGameModule } from './needle-game-module.js';
