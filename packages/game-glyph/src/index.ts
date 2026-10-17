export type {
  GlyphMark,
  GlyphStatus,
  InvalidReason,
  GlyphDrillId,
  GlyphPuzzle,
  GlyphSolution,
  GlyphMove,
  GlyphBoardState,
  GlyphPlayState,
  GlyphConstraint,
  GlyphConstraintKind,
} from './types.js';
export { GENERATOR_VERSION, MIN_DECODE_VERSION, GUESS_LIST_VERSION, WORD_LENGTH } from './types.js';

export {
  GLYPH_DRILL_IDS,
  GLYPH_DRILL_META,
  isGlyphDrillId,
  parseGlyphDrill,
  effectiveMaxGuesses,
  glyphDrillForcesHardMode,
  glyphDrillHidesBoardMarks,
} from './drills.js';

export {
  GLYPH_PRESETS,
  GLYPH_GAME_IDS,
  GLYPH_SCAFFOLD_GAME_ID,
  GLYPH_CONSTRAINT_GAME_ID,
  GLYPH_SIBLING_GAME_IDS,
  isGlyphPresetGameId,
  isGlyphGameId,
  presetForGameId,
  type GlyphPreset,
  type GlyphPresetId,
} from './presets.js';

export {
  GLYPH_SCAFFOLD_DISPLAY_NAME,
  GLYPH_SCAFFOLD_MAX_GUESSES,
  isGlyphScaffoldGameId,
  isGlyphSiblingGameId,
  scaffoldRevealCount,
  pickRevealedSlots,
  generateScaffoldPuzzle,
  findRevealedViolation,
  mergeRevealedCorrect,
  revealedLetters,
} from './scaffold.js';

export {
  GLYPH_CONSTRAINT_DISPLAY_NAME,
  GLYPH_CONSTRAINT_MAX_GUESSES,
  isGlyphConstraintGameId,
  isVowelLetter,
  constraintLabel,
  trueConstraintsForAnswer,
  orderConstraints,
  generateConstraintPuzzle,
  revealedConstraints,
  remainingConstraints,
  constraintCodes,
  parseConstraintCodes,
  shareOmitsRemainingConstraints,
} from './constraint.js';

export {
  markGuess,
  keyboardMarks,
  keyboardKeyStates,
  keyboardPriority,
  type KeyboardKeyState,
} from './mark.js';
export {
  violatesHardMode,
  findHardModeViolation,
  hardModeHintsForBoard,
  unmetPresentLetters,
  type HardModeBoardHints,
  type HardModeViolation,
} from './hard-mode.js';
export { initPlay, applyMove, isSolved, isFailed } from './play.js';
export {
  generatePuzzle,
  generateLinkedPuzzle,
  orderEasyBandOpeners,
  pickAnswers,
} from './generate.js';
export {
  ANSWER_DIVERSITY_THRESHOLD,
  answerDiversityScore,
  improveAnswerChemistry,
  vowelSignature,
} from './answer-chemistry.js';
export {
  answersShareLetter,
  pickLinkedAnswers,
  sharedLetters,
} from './linked-answers.js';
export { encode, decode } from './encode.js';
export {
  ANSWER_WORDS,
  ANSWER_DENYLIST,
  VALIDITY_WORDS,
  answersForDifficulty,
  bandForAnswer,
  isValidGuess,
} from './dictionary/lists.js';
export {
  createGlyphModule,
  createGlyphScaffoldModule,
  createGlyphConstraintModule,
  glyphGameModule,
  glyphDuoGameModule,
  glyphTrioGameModule,
  glyphQuadGameModule,
  glyphQuintGameModule,
  glyphHexGameModule,
  glyphSeptGameModule,
  glyphOctoGameModule,
  glyphScaffoldGameModule,
  glyphConstraintGameModule,
  GLYPH_MODULES,
} from './glyph-game-module.js';
export {
  validateGlyphOverride,
  normalizeGlyphWord,
  type GlyphOverrideResult,
  type GlyphOverrideErrorCode,
} from './override.js';
export { glyphCatalogueVersion, parseGlyphCatalogueToken } from './catalogue-token.js';
export {
  glyphShareGrid,
  glyphShareIncludesConstraints,
  glyphScoreLabel,
  glyphSolveOrder,
  glyphSolveOrderLine,
} from './share.js';
export {
  boardColdScore,
  coldBoardIndex,
  glyphKillerNarrative,
  type BoardColdScore,
} from './board-qol.js';
export {
  parGuesses,
  guessEfficiency,
  type GuessEfficiency,
  type GuessEfficiencyLabel,
} from './guess-efficiency.js';
export {
  REMAINING_CANDIDATES_DISPLAY_CAP,
  wordConsistentWithBoard,
  filterRemainingCandidates,
  capRemainingCandidates,
  remainingCandidates,
  type RemainingCandidatesBoard,
  type RemainingCandidatesResult,
  type RemainingCandidatesOptions,
} from './remaining-candidates.js';
