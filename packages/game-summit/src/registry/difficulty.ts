/**
 * Difficulty tiers (D6, opened in v2). Zod-free: the module, generate worker
 * and web read it.
 *
 * Every tier of a date shares the same six, battle seed and AI seed (the
 * pre-validated medium daily), so the fair-day pin covers all three; only the
 * trainer's mind changes. `medium` is the trainer's authored AI, `easy` is a
 * greedy-lite that slips often, and `hard` is the competent heuristic that
 * also takes every sure KO. A challenge may override easy or hard in content
 * (`tiers`). Dailies, streaks and boards are kept per tier by the platform.
 */
import type { TrainerAi } from './schemas.js';

export const SUMMIT_TIERS = ['easy', 'medium', 'hard'] as const;
export type SummitTier = (typeof SUMMIT_TIERS)[number];

/** Per-challenge overrides of the default easy and hard minds. */
export interface ChallengeTiers {
  readonly easy?: TrainerAi | undefined;
  readonly hard?: TrainerAi | undefined;
}

export const DEFAULT_TIER_AI: Readonly<Record<'easy' | 'hard', TrainerAi>> = {
  easy: { profile: 'greedy', params: { mistake: 0.4 } },
  hard: { profile: 'heuristic', params: { mistake: 0, sharp: 1 } },
};

/**
 * Levels added to the trainer's team at each tier. A mind alone barely moves
 * a trainer that already plays without mistakes, so hard also brings the
 * trainer's six up 5 levels (a level-override modifier, like Little Cup's,
 * still sets every level).
 */
export const TIER_LEVEL_BOOST: Readonly<Record<SummitTier, number>> = {
  easy: 0,
  medium: 0,
  hard: 5,
};

/** Shown under the difficulty picker. */
export const TIER_BLURB: Readonly<Record<SummitTier, string>> = {
  easy: 'The trainer slips up often. Same six, gentler battle.',
  medium: "The trainer's usual game.",
  hard: 'No mistakes, every sure knockout taken, and their team is 5 levels higher.',
};

export function isSummitTier(value: unknown): value is SummitTier {
  return typeof value === 'string' && (SUMMIT_TIERS as readonly string[]).includes(value);
}

/** The AI a trainer uses at a tier. */
export function tierAi(base: TrainerAi, tier: SummitTier, overrides?: ChallengeTiers): TrainerAi {
  if (tier === 'medium') return base;
  return overrides?.[tier] ?? DEFAULT_TIER_AI[tier];
}
