import type { Rng } from '@encore/engine-core';

/**
 * Multi-board answer chemistry (QoL D03).
 *
 * After the naive shuffle pick, if the set's letter / vowel coverage is poor,
 * later boards may be swapped for remaining in-band candidates via further RNG
 * draws. When the naive score is already at or above the threshold, no extra
 * RNG is consumed - those seeds match pre-chemistry `pickAnswers`.
 *
 * Classic (`count === 1`) never enters this path.
 */

/** AEIOU only; Y counts as a consonant for signature clustering. */
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/**
 * Below this score, chemistry may swap later picks.
 * Tuned so stacked letter pools (FLARE+LATER, THESE+ETHIC, CRANE+TRACE) trigger,
 * while ordinary complementary pairs pass through unchanged.
 */
export const ANSWER_DIVERSITY_THRESHOLD = 0.5;

/** Sorted unique vowels present in a word (e.g. CRANE → `AE`). */
export function vowelSignature(word: string): string {
  const seen = new Set<string>();
  for (const c of word.toUpperCase()) {
    if (VOWELS.has(c)) seen.add(c);
  }
  return [...seen].sort().join('');
}

/** 1 - |∩| / min(|A|,|B|) - low when one word's letters are mostly inside the other. */
function letterPoolDistance(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let inter = 0;
  for (const c of a) {
    if (b.has(c)) inter += 1;
  }
  const denom = Math.min(a.size, b.size) || 1;
  return 1 - inter / denom;
}

/**
 * Cheap diversity in [0, 1]. Higher = more complementary letter coverage.
 *
 * - letterPart: mix of mean and worst pairwise letter-pool distance
 * - vowelPart: distinct vowel-signature ratio across the set
 */
export function answerDiversityScore(words: readonly string[]): number {
  if (words.length <= 1) return 1;

  let worst = 1;
  let mean = 0;
  let pairs = 0;
  for (let i = 0; i < words.length; i++) {
    const a = new Set(words[i]!.toUpperCase());
    for (let j = i + 1; j < words.length; j++) {
      const b = new Set(words[j]!.toUpperCase());
      const dist = letterPoolDistance(a, b);
      worst = Math.min(worst, dist);
      mean += dist;
      pairs += 1;
    }
  }
  mean = pairs === 0 ? 1 : mean / pairs;
  const letterPart = 0.35 * mean + 0.65 * worst;
  const vowelPart = new Set(words.map(vowelSignature)).size / words.length;
  return letterPart * 0.7 + vowelPart * 0.3;
}

/**
 * Improve a naive multi-board pick when diversity is below `threshold`.
 *
 * RNG contract (same parent stream as the preceding shuffle):
 * 1. If score >= threshold, return a copy of `picked` with **no** further draws.
 * 2. Otherwise, for each later index `i` (1..n-1), while still below threshold:
 *    collect remaining candidates that strictly raise the set score when swapped
 *    into `i`, then `rng.pick` one. Displaced words return to the remaining pool.
 * 3. Index 0 is never swapped (keeps the lead secret stable).
 */
export function improveAnswerChemistry(
  rng: Rng,
  picked: readonly string[],
  remaining: readonly string[],
  threshold: number = ANSWER_DIVERSITY_THRESHOLD,
): string[] {
  if (picked.length <= 1) return [...picked];
  if (answerDiversityScore(picked) >= threshold) return [...picked];

  const result = [...picked];
  const pool = [...remaining];

  for (let i = 1; i < result.length; i++) {
    if (answerDiversityScore(result) >= threshold) break;

    const base = answerDiversityScore(result);
    const improvers: string[] = [];
    for (const cand of pool) {
      const trial = result.slice();
      trial[i] = cand;
      if (answerDiversityScore(trial) > base) {
        improvers.push(cand);
      }
    }
    if (improvers.length === 0) continue;

    const choice = rng.pick(improvers);
    const displaced = result[i]!;
    result[i] = choice;
    const at = pool.indexOf(choice);
    if (at >= 0) pool.splice(at, 1);
    pool.push(displaced);
  }

  return result;
}
