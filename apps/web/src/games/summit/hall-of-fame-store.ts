import {
  hallOfFameEntry,
  puzzleContext,
  summitContent,
  toJournal,
  validateJournalShape,
  type HallOfFameEntry,
  type SummitPlayState,
} from '@encore/game-summit';
import { latestChallenge } from '@encore/game-summit/challenges';

/** Wins recorded on this device (practice wins have no other home). */
export const HALL_OF_FAME_KEY = 'encore:summit-hall-of-fame';
export const HALL_OF_FAME_LIMIT = 300;

function isEntry(value: unknown): value is HallOfFameEntry {
  const e = value as Partial<HallOfFameEntry> | null;
  return (
    !!e &&
    typeof e.id === 'string' &&
    typeof e.mode === 'string' &&
    typeof e.challengeId === 'string' &&
    Array.isArray(e.teamSetIds) &&
    typeof e.score === 'number' &&
    typeof e.wonAt === 'string'
  );
}

export function loadHallOfFame(): HallOfFameEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HALL_OF_FAME_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/** Newest first; one entry per win (by id); local copies win ties. */
export function mergeHallOfFame(...lists: HallOfFameEntry[][]): HallOfFameEntry[] {
  const byId = new Map<string, HallOfFameEntry>();
  for (const list of lists) for (const e of list) if (!byId.has(e.id)) byId.set(e.id, e);
  const when = (e: HallOfFameEntry) => e.day ?? e.wonAt.slice(0, 10);
  return [...byId.values()].sort(
    (a, b) => when(b).localeCompare(when(a)) || b.wonAt.localeCompare(a.wonAt),
  );
}

export function recordHallOfFame(entry: HallOfFameEntry): void {
  try {
    const next = mergeHallOfFame([entry], loadHallOfFame()).slice(0, HALL_OF_FAME_LIMIT);
    localStorage.setItem(HALL_OF_FAME_KEY, JSON.stringify(next));
  } catch {
    // private mode or full storage: the play history still has dailies
  }
}

/**
 * Won battles in the play-state store (`{game}:daily:...`, `{game}:archive:...`,
 * practice slots). Signed-in players' dailies arrive here through progress
 * sync, so other devices' wins show too.
 */
export function hallOfFameFromPlayStates(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  gameIds: string | readonly string[],
): HallOfFameEntry[] {
  const ids = typeof gameIds === 'string' ? [gameIds] : gameIds;
  const out: HallOfFameEntry[] = [];
  for (const { key, value } of rows) {
    if (!ids.some((id) => key.startsWith(`${id}:`))) continue;
    const saved = value as { playState?: unknown; date?: unknown } | null;
    const state = saved?.playState as SummitPlayState | undefined;
    if (!state || state.phase !== 'over' || state.outcome !== 'won' || !state.puzzle) continue;
    const mode = key.split(':')[1] ?? 'daily';
    const day = typeof saved?.date === 'string' ? saved.date : null;
    try {
      // Only well-formed journals; a hand-edited save never enters the gallery.
      if (!Array.isArray(state.turns) || !validateJournalShape(toJournal(state)).ok) continue;
      const entry = hallOfFameEntry(state, {
        mode,
        day: mode === 'practice' ? null : day,
        wonAt: day ? `${day}T00:00:00.000Z` : new Date(0).toISOString(),
      });
      if (entry) out.push(entry);
    } catch {
      // unknown content version: skip
    }
  }
  return out;
}

/** Species names for an entry's six (lead first), or null if its content is unknown. */
export function entryTeam(
  entry: HallOfFameEntry,
): Array<{ species: string; lead: boolean }> | null {
  try {
    const { team } = puzzleContext(summitContent, entry);
    const order = [entry.lead, ...team.map((_, i) => i).filter((i) => i !== entry.lead)];
    return order.map((slot) => ({ species: team[slot]!.species, lead: slot === entry.lead }));
  } catch {
    return null;
  }
}

export type TrophyTier = 'gold' | 'silver' | 'bronze';

/** Frame for a winning team: gold from 900, silver from 700, bronze otherwise. */
export function trophyTier(score: number): TrophyTier {
  return score >= 900 ? 'gold' : score >= 700 ? 'silver' : 'bronze';
}

export interface HallOfFameStats {
  wins: number;
  bestScore: number;
  fastestTurns: number | null;
  flawless: number;
  challenges: number;
}

/** Best Battle Score recorded for a challenge on this device (local HoF). */
export function bestScoreForChallenge(
  entries: readonly HallOfFameEntry[],
  challengeId: string,
): number | null {
  let best: number | null = null;
  for (const e of entries) {
    if (e.challengeId !== challengeId) continue;
    if (best === null || e.score > best) best = e.score;
  }
  return best;
}

/** Headline numbers for the Hall of Fame. */
export function hallOfFameStats(entries: readonly HallOfFameEntry[]): HallOfFameStats {
  return {
    wins: entries.length,
    bestScore: entries.reduce((best, e) => Math.max(best, e.score), 0),
    fastestTurns: entries.length ? Math.min(...entries.map((e) => e.turns)) : null,
    flawless: entries.filter((e) => e.left === e.teamSetIds.length).length,
    challenges: new Set(entries.map((e) => e.challengeId)).size,
  };
}

function hofEntryLabel(entry: HallOfFameEntry): string {
  if (entry.mode === 'practice') return 'Practice';
  return entry.mode === 'archive' ? `${entry.day} (archive)` : (entry.day ?? 'Daily');
}

/** Spoiler-light clipboard text for a trophy card. */
export function hallOfFameShareText(entry: HallOfFameEntry, pageUrl: string): string | null {
  const team = entryTeam(entry);
  if (!team) return null;
  const challenge = latestChallenge(entry.challengeId);
  const tier = trophyTier(entry.score);
  const flawless = entry.left === entry.teamSetIds.length;
  const names = team.map((m) => (m.lead ? `${m.species} (lead)` : m.species)).join(', ');
  const lines = [
    'Summit Hall of Fame',
    `${challenge?.name ?? entry.challengeId} - ${hofEntryLabel(entry)}`,
    `Battle Score ${entry.score} (${tier})`,
    `${entry.turns} turns, ${entry.left} left${flawless ? ', flawless' : ''}`,
    `Team: ${names}`,
    pageUrl,
  ];
  return lines.join('\n');
}

export function entryFlawless(entry: HallOfFameEntry): boolean {
  return entry.left === entry.teamSetIds.length;
}
