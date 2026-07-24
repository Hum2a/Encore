export { weaveGameModule } from './weave-game-module.js';
export { encode, decode } from './encode.js';
export { generatePuzzle, BAND_CONFIG } from './generate.js';
export {
  applyMove,
  initPlay,
  isSolved,
  legalExtends,
  hintMove,
  remainingWords,
  usedCells,
} from './play.js';
export { solve, isUnique, isValidSolution } from './solver.js';
export { fromCell, toCell, neighbors, letterAt } from './grid.js';
export type {
  Cell,
  WallEdge,
  WeavePuzzle,
  WeaveSolution,
  WeaveWordPath,
  WeaveMove,
  WeavePlayState,
  InvalidReason,
} from './types.js';
export { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';
export { ANSWER_WORDS, ANSWER_SET } from './dictionary/answer-words.js';
export { VALIDITY_WORDS, VALIDITY_SET } from './dictionary/validity-words.js';
