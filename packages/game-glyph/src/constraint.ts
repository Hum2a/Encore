import type { GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { makeRng } from '@encore/engine-core';
import { pickAnswers } from './generate.js';
import {
  GLYPH_CONSTRAINT_GAME_ID,
  GLYPH_SIBLING_GAME_IDS,
} from './presets.js';
import {
  GENERATOR_VERSION,
  GUESS_LIST_VERSION,
  WORD_LENGTH,
  type GlyphConstraint,
  type GlyphPlayState,
  type GlyphPuzzle,
  type GlyphSolution,
} from './types.js';

export { GLYPH_CONSTRAINT_GAME_ID, GLYPH_SIBLING_GAME_IDS };
export const GLYPH_CONSTRAINT_DISPLAY_NAME = 'Glyph Constraint';
/** Same budget as classic Glyph. */
export const GLYPH_CONSTRAINT_MAX_GUESSES = 6;

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

export function isGlyphConstraintGameId(gameId: string): boolean {
  return gameId === GLYPH_CONSTRAINT_GAME_ID;
}

export function isVowelLetter(ch: string): boolean {
  return VOWELS.has(ch.toUpperCase());
}

/** Stable id + player label for one true fact about the answer. */
export function constraintLabel(c: GlyphConstraint): string {
  return c.label;
}

/**
 * Enumerate every true constraint for an uppercase answer.
 * Set membership is deterministic (sorted by id); order of reveal is RNG-shuffled later.
 */
export function trueConstraintsForAnswer(answer: string): GlyphConstraint[] {
  const word = answer.toUpperCase();
  if (!/^[A-Z]+$/.test(word) || word.length === 0) return [];

  const out: GlyphConstraint[] = [];
  const first = word[0]!;
  const last = word[word.length - 1]!;

  if (isVowelLetter(first)) {
    out.push({ id: 'sv', kind: 'starts-vowel', label: 'Starts with a vowel' });
  } else {
    out.push({ id: 'sc', kind: 'starts-consonant', label: 'Starts with a consonant' });
  }

  if (isVowelLetter(last)) {
    out.push({ id: 'ev', kind: 'ends-vowel', label: 'Ends with a vowel' });
  } else {
    out.push({ id: 'ec', kind: 'ends-consonant', label: 'Ends with a consonant' });
  }

  const letters = [...word];
  const unique = new Set(letters);
  if (unique.size === letters.length) {
    out.push({ id: 'nr', kind: 'no-repeats', label: 'No repeated letters' });
  } else {
    out.push({ id: 'hr', kind: 'has-repeats', label: 'Has a repeated letter' });
  }

  const seenVowels = new Set<string>();
  const seenConsonants = new Set<string>();
  for (const ch of unique) {
    if (isVowelLetter(ch)) {
      if (seenVowels.has(ch)) continue;
      seenVowels.add(ch);
      out.push({
        id: `v:${ch}`,
        kind: 'contains-vowel',
        letter: ch,
        label: `Contains vowel ${ch}`,
      });
    } else {
      if (seenConsonants.has(ch)) continue;
      seenConsonants.add(ch);
      out.push({
        id: `p:${ch}`,
        kind: 'letter-present',
        letter: ch,
        label: `Letter ${ch} present`,
      });
    }
  }

  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Seeded Fisher-Yates order of constraints (fair-day deterministic). */
export function orderConstraints(rng: Rng, constraints: readonly GlyphConstraint[]): GlyphConstraint[] {
  return rng.shuffle([...constraints]);
}

export function generateConstraintPuzzle(
  opts: GenerateOptions,
): Generated<GlyphPuzzle, GlyphSolution> {
  const rng = makeRng(opts.seed);
  const answers = pickAnswers(rng, opts.difficulty, 1);
  const answer = answers[0]!;
  const constraints = orderConstraints(rng, trueConstraintsForAnswer(answer));
  const puzzle: GlyphPuzzle = {
    version: GENERATOR_VERSION,
    wordLength: WORD_LENGTH,
    boardCount: 1,
    maxGuesses: GLYPH_CONSTRAINT_MAX_GUESSES,
    answers,
    guessListVersion: GUESS_LIST_VERSION,
    constraints,
  };
  return { puzzle, solution: { words: answers } };
}

/** Constraints the player has unlocked so far (never includes remaining). */
export function revealedConstraints(state: GlyphPlayState): readonly GlyphConstraint[] {
  const list = state.puzzle.constraints;
  if (!list?.length) return [];
  const n = Math.max(0, Math.min(state.revealedConstraintCount ?? 0, list.length));
  return list.slice(0, n);
}

/** Remaining (unrevealed) constraints - for tests / internal use; never share. */
export function remainingConstraints(state: GlyphPlayState): readonly GlyphConstraint[] {
  const list = state.puzzle.constraints;
  if (!list?.length) return [];
  const n = Math.max(0, Math.min(state.revealedConstraintCount ?? 0, list.length));
  return list.slice(n);
}

/**
 * Compact wire codes for encode (`id` is already compact).
 * Round-trip via {@link parseConstraintCodes}.
 */
export function constraintCodes(constraints: readonly GlyphConstraint[]): string {
  return constraints.map((c) => c.id).join('+');
}

export function parseConstraintCodes(
  codes: string,
  answer: string,
): GlyphConstraint[] | null {
  if (!codes) return [];
  const byId = new Map(trueConstraintsForAnswer(answer).map((c) => [c.id, c]));
  const out: GlyphConstraint[] = [];
  for (const id of codes.split('+').filter(Boolean)) {
    const c = byId.get(id);
    if (!c) return null;
    out.push(c);
  }
  return out;
}

/** True when share/UI must not list any constraint beyond those already revealed. */
export function shareOmitsRemainingConstraints(): true {
  return true;
}
