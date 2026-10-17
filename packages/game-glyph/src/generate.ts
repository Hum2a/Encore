import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import {
  ANSWER_DIVERSITY_THRESHOLD,
  answerDiversityScore,
  improveAnswerChemistry,
} from './answer-chemistry.js';
import { answersForDifficulty } from './dictionary/lists.js';
import { pickLinkedAnswers } from './linked-answers.js';
import type { GlyphPreset } from './presets.js';
import {
  GENERATOR_VERSION,
  GUESS_LIST_VERSION,
  type GlyphPuzzle,
  type GlyphSolution,
} from './types.js';

/**
 * QoL D04: stably order a picked easy set so more-common band words come first
 * (ascending index in {@link answersForDifficulty}('easy')). No RNG. Classic
 * (`count === 1`) is a no-op - same secret as the pre-reorder shuffle slice.
 */
export function orderEasyBandOpeners(words: readonly string[]): string[] {
  const band = answersForDifficulty('easy');
  const rank = new Map<string, number>();
  for (let i = 0; i < band.length; i++) {
    rank.set(band[i]!, i);
  }
  return [...words].sort(
    (a, b) =>
      (rank.get(a) ?? Number.POSITIVE_INFINITY) - (rank.get(b) ?? Number.POSITIVE_INFINITY),
  );
}

/**
 * Draw `count` unique answers from the difficulty band.
 *
 * Stream: one Fisher-Yates shuffle of the band. For `count > 1`, if the naive
 * slice scores below {@link ANSWER_DIVERSITY_THRESHOLD}, later boards may be
 * swapped via {@link improveAnswerChemistry} (further `rng.pick` draws only in
 * that case). Classic and diverse multi-board naive picks consume no extra RNG.
 *
 * Easy band only: after the pick (and optional chemistry), stably reorder so
 * more-common words open earlier boards ({@link orderEasyBandOpeners}). That
 * changes multi-board board order vs generatorVersion 4 (bumped to 5). Classic
 * single-board secrets are unchanged (reorder no-op).
 */
export function pickAnswers(rng: Rng, difficulty: Difficulty, count: number): string[] {
  const pool = answersForDifficulty(difficulty);
  if (pool.length < count) {
    throw new Error(`Glyph answer band ${difficulty} has ${pool.length} words; need ${count}`);
  }
  const shuffled = rng.shuffle(pool);
  const naive = shuffled.slice(0, count);
  let picked: string[];
  if (count <= 1) {
    picked = naive;
  } else if (answerDiversityScore(naive) >= ANSWER_DIVERSITY_THRESHOLD) {
    picked = naive;
  } else {
    picked = improveAnswerChemistry(rng, naive, shuffled.slice(count));
  }

  if (difficulty === 'easy') {
    return orderEasyBandOpeners(picked);
  }
  return picked;
}

function puzzleFromAnswers(
  preset: GlyphPreset,
  answers: string[],
): Generated<GlyphPuzzle, GlyphSolution> {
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

/** Classic daily / catalogue path - chemistry-aware `pickAnswers`. */
export function generatePuzzle(
  opts: GenerateOptions,
  preset: GlyphPreset,
): Generated<GlyphPuzzle, GlyphSolution> {
  const rng = makeRng(opts.seed);
  return puzzleFromAnswers(preset, pickAnswers(rng, opts.difficulty, preset.boardCount));
}

/**
 * Opt-in linked-answer generate (QoL D01). Not used by `GameModule.generate` /
 * `dailySeed` dailies - host/practice may call when the player opts in.
 */
export function generateLinkedPuzzle(
  opts: GenerateOptions,
  preset: GlyphPreset,
): Generated<GlyphPuzzle, GlyphSolution> {
  const rng = makeRng(opts.seed);
  return puzzleFromAnswers(preset, pickLinkedAnswers(rng, opts.difficulty, preset.boardCount));
}

export function gradeBand(difficulty: Difficulty): { score: number } {
  if (difficulty === 'easy') return { score: 20 };
  if (difficulty === 'hard') return { score: 80 };
  return { score: 50 };
}
