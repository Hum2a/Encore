import { dailySeed } from '@encore/engine-core';
import { generateSummit, type SummitGenerated } from './generate.js';
import type { ContentRegistry } from './registry/content.js';
import type { SummitTier } from './registry/difficulty.js';
import type { SummitPuzzle } from './types.js';

/** The puzzle at a difficulty tier (medium drops the field). */
export function withTier(puzzle: SummitPuzzle, tier: SummitTier): SummitPuzzle {
  const rest: { -readonly [K in keyof SummitPuzzle]: SummitPuzzle[K] } = { ...puzzle };
  delete rest.tier;
  return tier === 'medium' ? rest : { ...rest, tier };
}

/** A puzzle's difficulty tier. */
export function puzzleTier(puzzle: Pick<SummitPuzzle, 'tier'>): SummitTier {
  return puzzle.tier ?? 'medium';
}

/**
 * Generation at a tier. A tier's daily seed (`dailySeed(id, date, tier)`)
 * maps to the medium daily, so every tier of a date has the same six, seeds
 * and pre-validated pin; the tier only changes the trainer's AI.
 */
export function generateAtTier(
  content: ContentRegistry,
  challengeId: string,
  seed: string,
  tier: SummitTier,
  date?: string,
): SummitGenerated {
  const base =
    date !== undefined && seed === dailySeed(challengeId, date, tier)
      ? dailySeed(challengeId, date, 'medium')
      : seed;
  const generated = generateSummit(content, challengeId, base, date);
  return { ...generated, puzzle: withTier(generated.puzzle, tier) };
}
