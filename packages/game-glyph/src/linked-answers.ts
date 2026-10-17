import type { Difficulty, Rng } from '@encore/engine-core';
import { answersForDifficulty } from './dictionary/lists.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' as const;

/** Letters present in every word (uppercase). Empty when the set is not linked. */
export function sharedLetters(words: readonly string[]): string[] {
  if (words.length === 0) return [];
  let common: Set<string> | null = null;
  for (const word of words) {
    const letters = new Set(word.toUpperCase().replace(/[^A-Z]/g, ''));
    if (common === null) {
      common = letters;
      continue;
    }
    for (const ch of [...common]) {
      if (!letters.has(ch)) common.delete(ch);
    }
  }
  return common ? [...common].sort() : [];
}

/** True when every answer shares at least one letter. Classic (one board) is always linked. */
export function answersShareLetter(words: readonly string[]): boolean {
  if (words.length <= 1) return true;
  return sharedLetters(words).length > 0;
}

/**
 * Draw `count` unique answers that share at least one letter (QoL D01).
 *
 * Opt-in only - classic `dailySeed` generate keeps {@link pickAnswers}. Staff
 * themed dailies stay free-form overrides. Pure seeded RNG; no chemistry swaps
 * (linked sets deliberately overlap).
 *
 * Stream: for `count <= 1`, delegates to the same shuffle-first path as
 * {@link pickAnswers}. Otherwise picks an eligible shared letter, then
 * Fisher-Yates shuffles that letter's in-band pool and takes the first `count`.
 */
export function pickLinkedAnswers(rng: Rng, difficulty: Difficulty, count: number): string[] {
  const pool = answersForDifficulty(difficulty);
  if (pool.length < count) {
    throw new Error(`Glyph answer band ${difficulty} has ${pool.length} words; need ${count}`);
  }
  if (count <= 1) {
    return rng.shuffle(pool).slice(0, count);
  }

  const byLetter = new Map<string, string[]>();
  for (const letter of LETTERS) {
    byLetter.set(letter, []);
  }
  for (const word of pool) {
    const seen = new Set<string>();
    for (const ch of word) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      byLetter.get(ch)?.push(word);
    }
  }

  const eligible = [...LETTERS].filter((letter) => (byLetter.get(letter)?.length ?? 0) >= count);
  if (eligible.length === 0) {
    // Should not happen for SCOWL 5-letter bands at Glyph board counts.
    return rng.shuffle(pool).slice(0, count);
  }

  const letter = rng.pick(eligible);
  const candidates = byLetter.get(letter)!;
  return rng.shuffle(candidates).slice(0, count);
}
