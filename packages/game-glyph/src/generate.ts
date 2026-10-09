import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import { answersForDifficulty } from './dictionary/lists.js';
import type { GlyphPreset } from './presets.js';
import {
  GENERATOR_VERSION,
  GUESS_LIST_VERSION,
  type GlyphPuzzle,
  type GlyphSolution,
} from './types.js';

export function pickAnswers(rng: Rng, difficulty: Difficulty, count: number): string[] {
  const pool = answersForDifficulty(difficulty);
  if (pool.length < count) {
    throw new Error(`Glyph answer band ${difficulty} has ${pool.length} words; need ${count}`);
  }
  const shuffled = rng.shuffle(pool);
  return shuffled.slice(0, count);
}

export function generatePuzzle(
  opts: GenerateOptions,
  preset: GlyphPreset,
): Generated<GlyphPuzzle, GlyphSolution> {
  const rng = makeRng(opts.seed);
  const answers = pickAnswers(rng, opts.difficulty, preset.boardCount);
  const puzzle: GlyphPuzzle = {
    version: GENERATOR_VERSION,
    wordLength: preset.wordLength,
    boardCount: preset.boardCount,
    maxGuesses: preset.maxGuesses,
    answers,
    guessListVersion: GUESS_LIST_VERSION,
  };
  return { puzzle, solution: { words: answers } };
}

export function gradeBand(difficulty: Difficulty): { score: number } {
  if (difficulty === 'easy') return { score: 20 };
  if (difficulty === 'hard') return { score: 80 };
  return { score: 50 };
}
