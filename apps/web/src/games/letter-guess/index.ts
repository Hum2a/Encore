/**
 * Shared letter-guess chrome for Glyph and future siblings (Scaffold, Constraint).
 * CSS class names stay `glyph-*` (see `app.css`) to avoid visual / e2e breakage.
 * ADR 0020 - letter-guess family.
 */

export {
  letterGuessBoardClass,
  letterGuessBoardsClass,
  letterGuessGridClass,
  letterGuessKeyClass,
  letterGuessTileClass,
  type LetterGuessTileMark,
} from './classes.js';

export {
  LETTER_GUESS_FLIP_MS,
  LETTER_GUESS_FLIP_STAGGER_MS,
  LETTER_GUESS_KEYBOARD_ROWS,
  LETTER_GUESS_PIN_MIN_BOARDS,
  LETTER_GUESS_PIN_STORAGE_KEY,
  LETTER_GUESS_SHAKE_MS,
} from './constants.js';

export { LetterGuessBoards, type LetterGuessBoardsProps } from './boards.js';

export {
  useLetterGuessFlipTiming,
  useLetterGuessRowFlip,
  useLetterGuessShake,
  useLetterGuessSolvedLive,
} from './effects.js';

export { LetterGuessGrid, type LetterGuessGridProps } from './grid.js';

export {
  isLetterGuessTypingTarget,
  useLetterGuessKeys,
  type LetterGuessKeyHandlers,
} from './input.js';

export { LetterGuessKeyboard, type LetterGuessKeyboardProps } from './keyboard.js';

export {
  CONSTRAINT_GLOSSARY,
  classicLossFrequencyLine,
  duoGuessHelpLine,
  lettersThatCanRepeat,
  readDrillBests,
  recordDrillBest,
} from './qol.js';

export {
  loadPinnedBoardPref,
  savePinnedBoardPref,
  usePinnedBoard,
  type UsePinnedBoardOpts,
  type UsePinnedBoardResult,
} from './pin-board.js';

export {
  buildLetterGuessRowCells,
  LetterGuessTileRow,
  type LetterGuessCell,
  type LetterGuessTileRowProps,
} from './tile-row.js';
