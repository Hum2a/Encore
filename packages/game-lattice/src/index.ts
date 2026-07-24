export type {
  Digit,
  LatticePuzzle,
  LatticeSolution,
  LatticeMove,
  LatticePlayState,
  LatticeSnapshot,
  InvalidReason,
} from './types.js';
export {
  SIZE,
  BOX_H,
  BOX_W,
  CELL_COUNT,
  GENERATOR_VERSION,
  MIN_DECODE_VERSION,
} from './types.js';

export {
  toCell,
  fromCell,
  boxIndex,
  boxIndexCell,
  canPlace,
  conflictCells,
  allConflicts,
  noteBit,
  hasNote,
  peerCells,
} from './grid.js';

export { solve, isUnique, solvePuzzle, fillComplete, solveGrid } from './solver.js';
export { generatePuzzle, digGivens, latticeStrategy, GIVEN_TARGETS } from './generate.js';
export { initPlay, applyMove, isSolved, hintMove } from './play.js';
export { encode, decode } from './encode.js';
export { latticeGameModule } from './lattice-game-module.js';
