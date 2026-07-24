export type {
  Cell,
  Waypoint,
  WallEdge,
  StitchPuzzle,
  StitchSolution,
  StitchMove,
  StitchPlayState,
  InvalidReason,
} from './types.js';
export { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';

export { toCell, fromCell, neighbors, startCell, waypointAt, relabelByPathOrder } from './grid.js';

export { buildHamiltonianPath, snakePath, backbitePath } from './backbite.js';
export { solve, isUnique, isValidSolution, solvePuzzle } from './solver.js';
export {
  initPlay,
  applyMove,
  isSolved,
  legalExtends,
  hintMove,
  canonicalSolution,
} from './play.js';
export { deriveClues, minimisePuzzle, generatePuzzle, BAND_CONFIG } from './generate.js';
export { encode, decode } from './encode.js';
export { stitchGameModule, stitchStrategy } from './stitch-game-module.js';
