import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import {
  ANSWER_DIVERSITY_THRESHOLD,
  answerDiversityScore,
  improveAnswerChemistry,
} from './answer-chemistry.js';
import { answersForDifficulty } from './dictionary/lists.js';
import type { GlyphPreset } from './presets.js';
import {
  GENERATOR_VERSION,
  GUESS_LIST_VERSION,
  type GlyphPuzzle,
  type GlyphSolution,
} from './types.js';

/**
 * Draw `count` unique answers from the difficulty band.
 *
 * Stream: one Fisher-Yates shuffle of the band. For `count > 1`, if the naive
 * slice scores below {@link ANSWER_DIVERSITY_THRESHOLD}, later boards may be
 * swapped via {@link improveAnswerChemistry} (further `rng.pick` draws only in
 * that case). Classic and diverse multi-board naive picks consume no extra RNG.
 */
export function pickAnswers(rng: Rng, difficulty: Difficulty, count: number): string[] {
  const pool = answersForDifficulty(difficulty);
  if (pool.length < count) {
    throw new Error(`Glyph answer band ${difficulty} has ${pool.length} words; need ${count}`);
  }
  const shuffled = rng.shuffle(pool);
  const naive = shuffled.slice(0, count);
  if (count <= 1) return naive;

  if (answerDiversityScore(naive) >= ANSWER_DIVERSITY_THRESHOLD) {
    return naive;
  }

  return improveAnswerChemistry(rng, naive, shuffled.slice(count));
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
