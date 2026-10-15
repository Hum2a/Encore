import {
  gradeFromSolveTrace,
  type DifficultyScore,
  type GameModule,
  type Generated,
  type GenerateOptions,
  type Hint,
  type MoveResult,
} from '@encore/engine-core';
import { bandForAnswer } from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import { generatePuzzle, gradeBand } from './generate.js';
import { applyMove, initPlay, isFailed, isSolved } from './play.js';
import {
  generateConstraintPuzzle,
  GLYPH_CONSTRAINT_DISPLAY_NAME,
} from './constraint.js';
import {
  GLYPH_CONSTRAINT_GAME_ID,
  GLYPH_PRESETS,
  GLYPH_SCAFFOLD_GAME_ID,
  type GlyphPresetId,
} from './presets.js';
import {
  generateScaffoldPuzzle,
  GLYPH_SCAFFOLD_DISPLAY_NAME,
} from './scaffold.js';
import type { GlyphMove, GlyphPlayState, GlyphPuzzle, GlyphSolution } from './types.js';
import { GENERATOR_VERSION } from './types.js';

function glyphModuleBody(
  id: string,
  displayName: string,
  generate: (opts: GenerateOptions) => Generated<GlyphPuzzle, GlyphSolution>,
): GameModule<GlyphPuzzle, GlyphSolution, GlyphMove, GlyphPlayState> {
  return {
    id,
    displayName,
    generatorVersion: GENERATOR_VERSION,
    difficulties: ['easy', 'medium', 'hard'],

    generate,

    solve(puzzle, cap = Number.POSITIVE_INFINITY) {
      if (cap < 1) return [];
      return [{ words: [...puzzle.answers] }];
    },

    isUnique() {
      return true;
    },

    gradeDifficulty(puzzle): DifficultyScore {
      const band = bandForAnswer(puzzle.answers[0] ?? '');
      const { score } = gradeBand(band);
      return gradeFromSolveTrace({
        forcedSteps: 1,
        backtrackDepth: 0,
        branchingFactor: score >= 70 ? 4 : score >= 40 ? 2 : 1,
      });
    },

    init(puzzle) {
      return initPlay(puzzle);
    },

    applyMove(state, move): MoveResult<GlyphPlayState> {
      return applyMove(state, move);
    },

    isSolved(state) {
      return isSolved(state);
    },

    isFailed(state) {
      return isFailed(state);
    },

    hint(): Hint<GlyphMove> | null {
      return null;
    },

    encode(puzzle) {
      return encode(puzzle);
    },

    decode(encoded) {
      return decode(encoded);
    },
  };
}

export function createGlyphModule(
  presetId: GlyphPresetId,
): GameModule<GlyphPuzzle, GlyphSolution, GlyphMove, GlyphPlayState> {
  const preset = GLYPH_PRESETS[presetId];
  return glyphModuleBody(preset.gameId, preset.displayName, (opts) =>
    generatePuzzle(opts, preset),
  );
}

/** Scaffold sibling - seeded revealed letters, fewer max guesses. */
export function createGlyphScaffoldModule(): GameModule<
  GlyphPuzzle,
  GlyphSolution,
  GlyphMove,
  GlyphPlayState
> {
  return glyphModuleBody(GLYPH_SCAFFOLD_GAME_ID, GLYPH_SCAFFOLD_DISPLAY_NAME, generateScaffoldPuzzle);
}

/** Constraint sibling - classic board; misses unlock a true answer fact. */
export function createGlyphConstraintModule(): GameModule<
  GlyphPuzzle,
  GlyphSolution,
  GlyphMove,
  GlyphPlayState
> {
  return glyphModuleBody(
    GLYPH_CONSTRAINT_GAME_ID,
    GLYPH_CONSTRAINT_DISPLAY_NAME,
    generateConstraintPuzzle,
  );
}

export const glyphGameModule = createGlyphModule('classic');
export const glyphDuoGameModule = createGlyphModule('duo');
export const glyphTrioGameModule = createGlyphModule('trio');
export const glyphQuadGameModule = createGlyphModule('quad');
export const glyphQuintGameModule = createGlyphModule('quint');
export const glyphHexGameModule = createGlyphModule('hex');
export const glyphSeptGameModule = createGlyphModule('sept');
export const glyphOctoGameModule = createGlyphModule('octo');
export const glyphScaffoldGameModule = createGlyphScaffoldModule();
export const glyphConstraintGameModule = createGlyphConstraintModule();

export const GLYPH_MODULES = {
  glyph: glyphGameModule,
  'glyph-duo': glyphDuoGameModule,
  'glyph-trio': glyphTrioGameModule,
  'glyph-quad': glyphQuadGameModule,
  'glyph-quint': glyphQuintGameModule,
  'glyph-hex': glyphHexGameModule,
  'glyph-sept': glyphSeptGameModule,
  'glyph-octo': glyphOctoGameModule,
  'glyph-scaffold': glyphScaffoldGameModule,
  'glyph-constraint': glyphConstraintGameModule,
} as const;
