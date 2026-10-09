import type { Difficulty } from '@encore/engine-core';
import { VALIDITY_WORDS } from './validity-words.js';

const VALIDITY_SET = new Set(VALIDITY_WORDS);

/** Never used as a generated or default-override secret. Still guessable. */
export const ANSWER_DENYLIST = new Set([
  'BITCH',
  'CHODE',
  'COONS',
  'CRACK',
  'DICKS',
  'FAGGY',
  'FAGOT',
  'GOOKS',
  'HONKY',
  'KIKES',
  'NEGRO',
  'NIGGA',
  'NIGER',
  'PADDY',
  'PAKIS',
  'PENIS',
  'PIKEY',
  'PONCY',
  'PORNO',
  'PRICK',
  'PUBES',
  'PUSSY',
  'QUEER',
  'SLUTS',
  'SPICS',
  'SPICK',
  'TWATS',
  'WHORE',
]);

/** Secrets = full dictionary minus denylist, in VALIDITY_WORDS (Norvig) order. */
export const ANSWER_WORDS: readonly string[] = VALIDITY_WORDS.filter(
  (w) => !ANSWER_DENYLIST.has(w),
);

const EASY_END = Math.floor(ANSWER_WORDS.length * 0.4);
const MEDIUM_END = Math.floor(ANSWER_WORDS.length * 0.75);

/** Frequency-style bands: earlier Norvig-ranked entries are easier. */
export function answersForDifficulty(difficulty: Difficulty): readonly string[] {
  if (difficulty === 'easy') return ANSWER_WORDS.slice(0, EASY_END);
  if (difficulty === 'hard') return ANSWER_WORDS.slice(MEDIUM_END);
  return ANSWER_WORDS.slice(EASY_END, MEDIUM_END);
}

export function bandForAnswer(word: string): Difficulty {
  const i = ANSWER_WORDS.indexOf(word);
  if (i < 0) return 'medium';
  if (i < EASY_END) return 'easy';
  if (i < MEDIUM_END) return 'medium';
  return 'hard';
}

export function isValidGuess(word: string): boolean {
  return VALIDITY_SET.has(word.toUpperCase());
}

export { VALIDITY_WORDS };
