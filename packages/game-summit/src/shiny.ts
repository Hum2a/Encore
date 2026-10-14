import { dailySeed, makeRng } from '@encore/engine-core';

/** About one day in this many is a shiny day. */
export const SHINY_DAY_ODDS = 20;

/**
 * Cosmetic shiny day (S12, section 9 #29): a deterministic roll per
 * challenge and date. On a shiny day one of the player's Pokémon (this slot)
 * is drawn shiny. Visual only: it never changes the battle or the score.
 */
export function shinyDaySlot(challengeId: string, date: string, teamSize: number): number | null {
  if (teamSize < 1) return null;
  const rng = makeRng(`${dailySeed(challengeId, date, 'medium')}:shiny`);
  if (rng.int(1, SHINY_DAY_ODDS) !== 1) return null;
  return rng.int(0, teamSize - 1);
}
