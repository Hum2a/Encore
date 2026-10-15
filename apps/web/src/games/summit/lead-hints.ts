import type { CoachAdvice, CompiledSet, HallOfFameEntry } from '@encore/game-summit';

export interface SoftLeadHint {
  slot: number;
  species: string;
  reason: string;
}

/**
 * Soft recommended-lead tip from coach scoring without journaling a coach ask (P01).
 * Returns null when the current lead already matches the top tip or the tip is weak.
 */
export function softRecommendedLead(
  advice: CoachAdvice,
  currentLead: number,
  minScore = 1,
): SoftLeadHint | null {
  const top = advice.picks[0];
  if (!top || top.slot === currentLead) return null;
  if (top.score < minScore) return null;
  return {
    slot: top.slot,
    species: top.species,
    reason: top.reasons[0] ?? 'Looks like a solid lead into this foe.',
  };
}

/**
 * Newest Hall of Fame win for a challenge (daily/archive preferred over practice).
 */
export function lastWinForChallenge(
  entries: readonly HallOfFameEntry[],
  challengeId: string,
): HallOfFameEntry | null {
  const preferred = entries.find(
    (e) => e.challengeId === challengeId && e.mode !== 'practice',
  );
  if (preferred) return preferred;
  return entries.find((e) => e.challengeId === challengeId) ?? null;
}

/**
 * Slot on today's six that matches a prior winning lead species, or null if illegal (P02).
 */
export function matchLeadSpeciesOnTeam(
  team: readonly Pick<CompiledSet, 'species'>[],
  leadSpecies: string | null | undefined,
): number | null {
  if (!leadSpecies) return null;
  const want = leadSpecies.toLowerCase();
  const slot = team.findIndex((set) => set.species.toLowerCase() === want);
  return slot >= 0 ? slot : null;
}

export interface SameLeadHint {
  slot: number;
  species: string;
}

/** One-tap "same lead as last win" when that species is still on the six. */
export function sameLeadAsLastWin(
  entries: readonly HallOfFameEntry[],
  challengeId: string,
  team: readonly Pick<CompiledSet, 'species'>[],
  leadSpeciesFromEntry: string | null,
): SameLeadHint | null {
  if (!lastWinForChallenge(entries, challengeId)) return null;
  const slot = matchLeadSpeciesOnTeam(team, leadSpeciesFromEntry);
  if (slot === null) return null;
  return { slot, species: team[slot]!.species };
}
