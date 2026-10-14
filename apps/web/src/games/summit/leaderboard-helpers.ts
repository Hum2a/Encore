import {
  battleScore,
  decodeSummit,
  summitContent,
  validateJournalShape,
  type ScoreBreakdown,
  type SummitPlayState,
} from '@encore/game-summit';
import type { LeaderboardBoard, LeaderboardEntry, SummitDayStats } from '@encore/shared';

export type SummitTab = 'today' | 'season' | 'streaks' | 'alltime';

export const SUMMIT_TABS: ReadonlyArray<{ id: SummitTab; label: string; board: LeaderboardBoard }> =
  [
    { id: 'today', label: 'Today', board: 'battle_daily' },
    { id: 'season', label: 'Season', board: 'battle_season' },
    { id: 'streaks', label: 'Streaks', board: 'streak' },
    { id: 'alltime', label: 'All-time', board: 'battle_alltime' },
  ];

export function summitTab(value: string | null): SummitTab {
  return SUMMIT_TABS.some((t) => t.id === value) ? (value as SummitTab) : 'today';
}

/** Six pips: the Pokémon left standing first, then the ones knocked out. */
export function pipsForLeft(left: number): Array<'standing' | 'down'> {
  const standing = Math.max(0, Math.min(6, Math.round(left)));
  return Array.from({ length: 6 }, (_, i) => (i < standing ? 'standing' : 'down'));
}

/** The Battle Score breakdown for a Today entry (null when fields are missing or out of bounds). */
export function entryBreakdown(entry: LeaderboardEntry): ScoreBreakdown | null {
  const { outcome, left, hpPermille, turns, redKos } = entry;
  if (outcome === undefined || left === undefined || hpPermille === undefined) return null;
  if (turns === undefined || redKos === undefined) return null;
  const coach = entry.coached ? { coachUsed: true } : {};
  try {
    return battleScore({ outcome, left, hpPermille, turns, redKos, forfeited: false, ...coach })
      .breakdown;
  } catch {
    // A give-up can have Pokémon left on a loss, which the plain bounds reject.
    try {
      return battleScore({ outcome, left, hpPermille, turns, redKos, forfeited: true, ...coach })
        .breakdown;
    } catch {
      return null;
    }
  }
}

/** "Top 12%" from a percentile (share of battles that scored lower). */
export function topPercent(percentile: number): string {
  const top = Math.max(1, Math.min(100, Math.round(100 - percentile)));
  return `Top ${top}%`;
}

/** "0-49", ..., "950-999", "1000". */
export function bucketLabel(index: number): string {
  return index >= 20 ? '1000' : `${index * 50}-${index * 50 + 49}`;
}

/**
 * Enough play state for `ReplayViewer` from a stored journal: the puzzle,
 * the locked lead and the actions with their log hashes (snapshots are
 * rebuilt by re-simulating in the battle worker).
 */
export function replayStateFromJournal(
  gameId: string,
  journal: unknown,
): { playState: SummitPlayState } | null {
  const check = validateJournalShape(journal);
  if (!check.ok) return null;
  try {
    const puzzle = decodeSummit(summitContent, check.journal.puzzle, gameId);
    const playState = {
      puzzle,
      phase: 'over',
      lead: check.journal.lead,
      turns: check.journal.actions.map((action, i) => ({
        action,
        logHash: check.journal.hashes[i]!,
      })),
      outcome: check.journal.outcome,
      forfeited: check.journal.forfeited,
      voidReason: null,
      ...(check.journal.draft
        ? { drafted: check.journal.draft, draftPick: check.journal.draft.length }
        : {}),
    } as unknown as SummitPlayState;
    return { playState };
  } catch {
    return null;
  }
}

export interface LeadStat {
  id: string;
  name: string;
  plays: number;
  /** Share of the day's official battles that led with this set (0-100). */
  share: number;
  /** Wins with this lead as a percentage, or null before 0017 data. */
  winRate: number | null;
}

/** Lead popularity and per-lead win rate, most popular first (ties by name). */
export function leadStats(
  stats: Pick<SummitDayStats, 'plays' | 'leadHistogram' | 'leadWins'>,
  nameOf: (setId: string) => string,
  limit = 6,
): LeadStat[] {
  const total = Math.max(1, stats.plays);
  const hasWins = Object.keys(stats.leadWins).length > 0;
  return Object.entries(stats.leadHistogram)
    .filter(([, plays]) => plays > 0)
    .map(([id, plays]) => ({
      id,
      name: nameOf(id),
      plays,
      share: Math.round((plays / total) * 100),
      winRate: hasWins ? Math.round(((stats.leadWins[id] ?? 0) / plays) * 100) : null,
    }))
    .sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Whole-number win rate for the day, or null with no battles. */
export function dayWinRate(stats: Pick<SummitDayStats, 'plays' | 'wins'>): number | null {
  return stats.plays > 0 ? Math.round((stats.wins / stats.plays) * 100) : null;
}
