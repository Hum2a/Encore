import { ANSWER_WORDS, isValidGuess } from './dictionary/lists.js';
import { encode } from './encode.js';
import { presetForGameId } from './presets.js';
import { GENERATOR_VERSION, GUESS_LIST_VERSION, type GlyphPuzzle } from './types.js';

const ANSWER_SET = new Set(ANSWER_WORDS);

export type GlyphOverrideErrorCode =
  'game' | 'count' | 'unique' | 'shape' | 'unknown' | 'not-answer';

export type GlyphOverrideResult =
  | { ok: true; answers: string[]; encoded: string; puzzle: GlyphPuzzle }
  | { ok: false; error: string; code: GlyphOverrideErrorCode };

export function normalizeGlyphWord(raw: string): string {
  return raw.trim().toUpperCase();
}

export function validateGlyphOverride(
  gameId: string,
  words: readonly string[],
  opts?: { allowValidityOnly?: boolean },
): GlyphOverrideResult {
  const preset = presetForGameId(gameId);
  if (!preset) {
    return { ok: false, error: 'Unknown Glyph game', code: 'game' };
  }
  const answers = words.map(normalizeGlyphWord);
  if (answers.length !== preset.boardCount) {
    return {
      ok: false,
      error: `Need ${preset.boardCount} unique words`,
      code: 'count',
    };
  }
  if (new Set(answers).size !== answers.length) {
    return { ok: false, error: 'Answers must be unique', code: 'unique' };
  }
  for (const word of answers) {
    if (word.length !== preset.wordLength || !/^[A-Z]+$/.test(word)) {
      return {
        ok: false,
        error: `Each word must be ${preset.wordLength} letters A-Z`,
        code: 'shape',
      };
    }
    if (!isValidGuess(word)) {
      return { ok: false, error: `${word} is not in the guess list`, code: 'unknown' };
    }
    if (!ANSWER_SET.has(word) && !opts?.allowValidityOnly) {
      return {
        ok: false,
        error: `${word} is not an answer-list word (confirm to force)`,
        code: 'not-answer',
      };
    }
  }
  const puzzle: GlyphPuzzle = {
    version: GENERATOR_VERSION,
    wordLength: preset.wordLength,
    boardCount: preset.boardCount,
    maxGuesses: preset.maxGuesses,
    answers,
    guessListVersion: GUESS_LIST_VERSION,
  };
  return { ok: true, answers, encoded: encode(puzzle), puzzle };
}
