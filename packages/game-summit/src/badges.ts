import { summitContent, type ContentRegistry } from './registry/content.js';

/**
 * Badges (S12, section 9 #22). Pure rules shared by the API (authoritative for
 * signed-in players, from verified official results) and the web shell
 * (guests keep theirs on the device). Practice never earns badges.
 */
export const SUMMIT_BADGES = [
  { id: 'first-win', name: 'First win', description: 'Win an official Summit battle.' },
  { id: 'flawless', name: 'Flawless', description: 'Win with all six still standing.' },
  { id: 'speedrun', name: 'Speedrun', description: 'Win in 8 turns or fewer.' },
  { id: 'no-switch', name: 'Stand firm', description: 'Win without switching out once.' },
  {
    id: 'comeback',
    name: 'Comeback',
    description: 'Win with one Pokémon left on less than a tenth of its HP.',
  },
  { id: 'streak-3', name: 'Three in a row', description: 'Win 3 days running.' },
  { id: 'streak-7', name: 'A week up there', description: 'Win 7 days running.' },
  { id: 'streak-30', name: 'A month up there', description: 'Win 30 days running.' },
  { id: 'every-trainer', name: 'Beat them all', description: 'Beat every Summit trainer.' },
] as const;

export type BadgeId = (typeof SUMMIT_BADGES)[number]['id'];
export const BADGE_IDS: readonly BadgeId[] = SUMMIT_BADGES.map((b) => b.id);

export function isBadgeId(id: string): id is BadgeId {
  return (BADGE_IDS as readonly string[]).includes(id);
}

export interface BadgeResult {
  outcome: 'won' | 'lost' | 'draw';
  forfeited: boolean;
  left: number;
  hpPermille: number;
  turns: number;
  /** Voluntary switches (forced switches after a faint do not count). */
  switches?: number;
  /** Battle team size (6 except on small-team days). */
  teamSize?: number;
}

/** Badges a single official result earns. */
export function battleBadges(result: BadgeResult): BadgeId[] {
  if (result.outcome !== 'won' || result.forfeited) return [];
  const team = result.teamSize ?? 6;
  const badges: BadgeId[] = ['first-win'];
  if (result.left === team) badges.push('flawless');
  if (result.turns <= 8) badges.push('speedrun');
  if (result.switches === 0) badges.push('no-switch');
  // hpPermille averages the whole team, so one Pokémon under 10% is <= 100 / team.
  if (result.left === 1 && result.hpPermille * team <= 100) badges.push('comeback');
  return badges;
}

/** Streak milestones reached by a daily win streak. */
export function streakBadges(currentStreak: number): BadgeId[] {
  return ([3, 7, 30] as const)
    .filter((n) => currentStreak >= n)
    .map((n) => `streak-${n}` as BadgeId);
}

/** Every trainer that has a Summit challenge. */
export function summitTrainerIds(content: ContentRegistry = summitContent): string[] {
  return [...new Set(content.list('challenge').map((c) => c.trainer.id))].sort();
}

/** True when the challenges won between them cover every trainer. */
export function beatEveryTrainer(
  wonChallengeIds: Iterable<string>,
  content: ContentRegistry = summitContent,
): boolean {
  const won = new Set(wonChallengeIds);
  const beaten = new Set(
    content
      .list('challenge')
      .filter((c) => won.has(c.id))
      .map((c) => c.trainer.id),
  );
  return summitTrainerIds(content).every((id) => beaten.has(id));
}
