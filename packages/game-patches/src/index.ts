export type {
  Cell,
  ShapeClass,
  PatchesClue,
  Rect,
  PatchesPuzzle,
  PatchesSolution,
  PatchesMove,
  PatchesPlayState,
  InvalidReason,
} from './types.js';
export { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';

export { toCell, fromCell, inBounds } from './grid.js';
export {
  rectArea,
  rectHeight,
  rectWidth,
  normalizeRect,
  rectsEqual,
  cellInRect,
  rectsOverlap,
  shapeOf,
  matchesShape,
  matchesClue,
  rectInGrid,
  paintRegions,
  coversAll,
  rectFromCorners,
  resizeRectToward,
} from './rect.js';
export { candidateRects, solve, isUnique, solvePuzzle } from './solver.js';
export { initPlay, applyMove, isSolved, hintMove, regionMismatchesClue } from './play.js';
export { bipartition, generatePuzzle, BAND_CONFIG, MIN_REGION_AREA } from './generate.js';
export { encode, decode } from './encode.js';
export { patchesGameModule } from './patches-game-module.js';
