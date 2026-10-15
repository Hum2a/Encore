import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import { pickAnswers } from './generate.js';
import type { HardModeViolation } from './hard-mode.js';
import {
  GLYPH_SCAFFOLD_GAME_ID,
  GLYPH_SIBLING_GAME_IDS,
} from './presets.js';
import {
  GENERATOR_VERSION,
  GUESS_LIST_VERSION,
  WORD_LENGTH,
  type GlyphPuzzle,
  type GlyphSolution,
} from './types.js';

export { GLYPH_SCAFFOLD_GAME_ID, GLYPH_SIBLING_GAME_IDS };
export const GLYPH_SCAFFOLD_DISPLAY_NAME = 'Glyph Scaffold';
/** Tighter than classic Glyph (6). */
export const GLYPH_SCAFFOLD_MAX_GUESSES = 5;

export function isGlyphScaffoldGameId(gameId: string): boolean {
  return gameId === GLYPH_SCAFFOLD_GAME_ID;
}

export function isGlyphSiblingGameId(gameId: string): boolean {
  return (GLYPH_SIBLING_GAME_IDS as readonly string[]).includes(gameId);
}

/** Easy gets two seeded greens; medium/hard get one. */
export function scaffoldRevealCount(difficulty: Difficulty): number {
  return difficulty === 'easy' ? 2 : 1;
}

/**
 * Pick distinct slot indices via RNG and fill them with the answer's letters.
 * Remaining slots stay `''`.
 */
export function pickRevealedSlots(rng: Rng, answer: string, count: number): string[] {
  const len = answer.length;
  const n = Math.min(Math.max(0, count), len);
  const indices = rng.shuffle(Array.from({ length: len }, (_, i) => i)).slice(0, n);
  const revealed = Array.from({ length: len }, () => '');
  for (const i of indices) {
    revealed[i] = answer[i]!;
  }
  return revealed;
}

export function generateScaffoldPuzzle(
  opts: GenerateOptions,
): Generated<GlyphPuzzle, GlyphSolution> {
  const rng = makeRng(opts.seed);
  const answers = pickAnswers(rng, opts.difficulty, 1);
  const answer = answers[0]!;
  const revealed = pickRevealedSlots(rng, answer, scaffoldRevealCount(opts.difficulty));
  const puzzle: GlyphPuzzle = {
    version: GENERATOR_VERSION,
    wordLength: WORD_LENGTH,
    boardCount: 1,
    maxGuesses: GLYPH_SCAFFOLD_MAX_GUESSES,
    answers,
    guessListVersion: GUESS_LIST_VERSION,
    revealed,
  };
  return { puzzle, solution: { words: answers } };
}

/** Draft breaks a seeded scaffold lock (correct letter in place). */
export function findRevealedViolation(
  draft: string,
  revealed: readonly string[] | undefined,
): HardModeViolation | null {
  if (!revealed?.length) return null;
  const n = Math.min(draft.length, revealed.length);
  for (let i = 0; i < n; i++) {
    const need = revealed[i];
    if (need && draft[i] !== need) {
      return { kind: 'correct', letter: need, slot: i + 1 };
    }
  }
  return null;
}

/** Merge scaffold locks into hard-mode requiredCorrect (scaffold wins on conflict). */
export function mergeRevealedCorrect(
  wordLength: number,
  revealed: readonly string[] | undefined,
  requiredCorrect?: readonly string[] | null,
): readonly string[] {
  const out = Array.from({ length: wordLength }, (_, i) => requiredCorrect?.[i] ?? '');
  if (!revealed) return out;
  for (let i = 0; i < wordLength && i < revealed.length; i++) {
    if (revealed[i]) out[i] = revealed[i]!;
  }
  return out;
}

/** Letters locked by scaffold, for keyboard seeding. */
export function revealedLetters(revealed: readonly string[] | undefined): string[] {
  if (!revealed) return [];
  return revealed.filter((ch) => Boolean(ch));
}
