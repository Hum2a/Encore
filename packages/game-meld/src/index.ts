export type {
  MeldCell,
  MeldMerge,
  MeldMove,
  MeldPlayState,
  MeldPuzzle,
  MeldShape,
  MeldSnapshot,
  MeldSolution,
  MeldTile,
  MeldTileKind,
} from './types.js';
export {
  GENERATOR_VERSION,
  MELD_SHAPES,
  MIN_DECODE_VERSION,
  shapeForDifficulty,
} from './types.js';
export {
  addTile,
  applyMergeCells,
  areAdjacent,
  canMergeTiles,
  cellsKey,
  countTiles,
  hasLegalMerge,
  isNumberTile,
  isSingleTile,
  isWildcard,
  legalMerges,
  legalTargets,
  mergeValue,
  multiplyTile,
  neighbors4,
  numberTile,
  tileKey,
  tileLabel,
} from './tiles.js';
export {
  clearsWithin,
  GENERATE_SOLVE_BUDGET,
  isSolvable,
  solve,
  solveFrom,
  solveTrace,
  SOLVE_BUDGET,
} from './solver.js';
export { generatePuzzle } from './generate.js';
export {
  applyMove,
  hintMove,
  initPlay,
  isSolved,
  isStuck,
  MELD_REJECT_COPY,
  replayMoves,
  tilesLeft,
} from './play.js';
export { decode, encode } from './encode.js';
export { meldGameModule } from './meld-game-module.js';
