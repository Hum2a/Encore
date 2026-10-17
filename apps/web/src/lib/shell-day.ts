/** Pure shell, home, archive, and catalogue helpers. No seeds, scores, or streak rules. */

export type TitleKind = 'Daily' | 'Practice' | 'Archive' | 'Catalogue';

export function formatEncoreTitle(game: string, kind: TitleKind): string {
  return `Encore - ${game} - ${kind}`;
}

export function msUntilUtcMidnight(nowMs: number): number {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return Math.max(0, next - nowMs);
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const row = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      const cur = row[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + cost);
      prev = cur;
    }
  }
  return row[n]!;
}

/** Up to `limit` catalog display names nearest to a mistyped id or name. */
export function closestCatalogNames(query: string, names: readonly string[], limit = 3): string[] {
  const q = query.trim().toLowerCase();
  const ranked = names.map((name) => {
    const n = name.toLowerCase();
    const distance = q ? levenshtein(q, n) : 0;
    const includes = q && (n.includes(q) || q.includes(n)) ? 0 : 1;
    return { name, distance, includes };
  });
  ranked.sort(
    (a, b) => a.includes - b.includes || a.distance - b.distance || a.name.localeCompare(b.name),
  );
  return ranked.slice(0, limit).map((r) => r.name);
}

export type FamilyId =
  'grid-logic' | 'letter-guess' | 'animal-guess' | 'geography' | 'pokemon-battle';

const FAMILY_BY_INITIAL: Record<string, FamilyId> = {
  l: 'grid-logic',
  w: 'letter-guess',
  m: 'animal-guess',
  g: 'geography',
  p: 'pokemon-battle',
};

export function familyForInitial(key: string): FamilyId | null {
  return FAMILY_BY_INITIAL[key.toLowerCase()] ?? null;
}

export function timeOfDayGreeting(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const TIPS = [
  'Replay any day from the archive. The puzzle for that date never changes.',
  'Practice uses a different board from today, so you can learn without touching your daily.',
  'A clear on today is the only result that moves your streak.',
  'Hints are optional. Your result still counts if you use one.',
  'Catalogue progress stays on this browser until you sign in.',
  'Press slash to jump to a game, the archive, or your account.',
  'The day rolls over at 00:00 UTC, even if your evening is still going.',
] as const;

export function footerTip(index: number): string {
  const i = ((index % TIPS.length) + TIPS.length) % TIPS.length;
  return TIPS[i]!;
}

export function tipIndexForIso(iso: string): number {
  const day = Number(iso.slice(8, 10));
  return Number.isFinite(day) ? day : 0;
}

export function relativeDayLabel(isoDate: string, today: string): string {
  const a = Date.parse(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  const b = Date.parse(`${today.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return isoDate.slice(0, 10);
  const days = Math.round((b - a) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return isoDate.slice(0, 10);
}

export type ArchiveMark = 'clear' | 'loss' | 'miss' | 'open' | 'future';

export function archiveMark(
  date: string,
  today: string,
  entry: { completed: boolean; elapsedMs: number | null } | undefined,
): ArchiveMark {
  if (date > today) return 'future';
  if (entry?.completed) return 'clear';
  if (entry && !entry.completed && entry.elapsedMs != null) return 'loss';
  if (date === today) return 'open';
  return 'miss';
}

export function adjacentMiss(
  missDates: readonly string[],
  anchor: string,
): { prev: string | null; next: string | null } {
  const sorted = [...missDates].sort();
  let prev: string | null = null;
  let next: string | null = null;
  for (const date of sorted) {
    if (date < anchor) prev = date;
    if (date > anchor && !next) next = date;
  }
  return { prev, next };
}

export function monthClearsAndBest(
  entries: readonly { date: string; completed: boolean; elapsedMs: number | null }[],
  month: string,
): { clears: number; bestMs: number | null } {
  let clears = 0;
  let bestMs: number | null = null;
  for (const entry of entries) {
    if (!entry.date.startsWith(month) || !entry.completed) continue;
    clears += 1;
    if (entry.elapsedMs != null && (bestMs == null || entry.elapsedMs < bestMs)) {
      bestMs = entry.elapsedMs;
    }
  }
  return { clears, bestMs };
}

/** Copy only. Does not decide whether a streak should freeze. */
export function streakMissLine(yesterdayCleared: boolean): string | null {
  if (yesterdayCleared) return null;
  return 'A missed UTC day breaks the streak. There is no freeze to spend.';
}

export function spoilerFreeShare(text: string): string {
  const kept = text
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line, index) => index === 0 || /^\d{4}-\d{2}-\d{2}$/.test(line.trim()));
  return kept.join('\n');
}

export function localTimeNote(timeLabel: string): string {
  return `Played around ${timeLabel} local time. The daily id stays on UTC.`;
}

export function prefersReducedData(stored: string | null, saveData: boolean): boolean {
  if (stored === '1' || stored === 'on') return true;
  if (stored === '0' || stored === 'off') return false;
  return saveData;
}

export type ReleaseBucket = 'summit' | 'glyph' | 'grids' | 'other';

export function releaseBucket(text: string): ReleaseBucket {
  const t = text.toLowerCase();
  if (/\b(summit|pokemon|pokémon)\b/.test(t)) return 'summit';
  if (/\bglyph\b/.test(t)) return 'glyph';
  if (/\b(stitch|quilt|weave|lattice|polar|crest|rung|needle|grid)\b/.test(t)) return 'grids';
  return 'other';
}

export function entryMatchesBucket(
  lines: readonly string[],
  bucket: 'all' | ReleaseBucket,
): boolean {
  if (bucket === 'all') return true;
  return lines.some((line) => releaseBucket(line) === bucket);
}

export type TextPart = { kind: 'text'; text: string } | { kind: 'game'; id: string; text: string };

export function linkGameMentions(
  line: string,
  games: readonly { id: string; name: string }[],
): TextPart[] {
  const ordered = [...games].sort((a, b) => b.name.length - a.name.length);
  const parts: TextPart[] = [];
  let rest = line;
  while (rest.length > 0) {
    let hit: { index: number; id: string; name: string } | null = null;
    for (const game of ordered) {
      const index = rest.toLowerCase().indexOf(game.name.toLowerCase());
      if (index < 0) continue;
      if (
        !hit ||
        index < hit.index ||
        (index === hit.index && game.name.length > hit.name.length)
      ) {
        hit = { index, id: game.id, name: rest.slice(index, index + game.name.length) };
      }
    }
    if (!hit) {
      parts.push({ kind: 'text', text: rest });
      break;
    }
    if (hit.index > 0) parts.push({ kind: 'text', text: rest.slice(0, hit.index) });
    parts.push({ kind: 'game', id: hit.id, text: hit.name });
    rest = rest.slice(hit.index + hit.name.length);
  }
  return parts;
}

export function undoDepth(gameId: string, playState: unknown): number {
  if (!playState || typeof playState !== 'object') return 0;
  const state = playState as Record<string, unknown>;
  if (gameId === 'stitch' && Array.isArray(state.path)) return Math.max(0, state.path.length - 1);
  if (gameId === 'weave' && Array.isArray(state.activePath)) return state.activePath.length;
  if (Array.isArray(state.history)) return state.history.length;
  if (gameId === 'stub' && Array.isArray(state.guesses)) return state.guesses.length;
  if (typeof state.draft === 'string') return state.draft.length;
  return 0;
}

export type PersonalBests = {
  bestTimeMs: number | null;
  fewestGuesses: number | null;
  fewestHints: number | null;
};

export function emptyBests(): PersonalBests {
  return { bestTimeMs: null, fewestGuesses: null, fewestHints: null };
}

export function foldPersonalBest(
  prev: PersonalBests,
  next: { timeMs?: number | null; guesses?: number | null; hints?: number | null },
): PersonalBests {
  const bestTimeMs =
    next.timeMs != null && (prev.bestTimeMs == null || next.timeMs < prev.bestTimeMs)
      ? next.timeMs
      : prev.bestTimeMs;
  const fewestGuesses =
    next.guesses != null && (prev.fewestGuesses == null || next.guesses < prev.fewestGuesses)
      ? next.guesses
      : prev.fewestGuesses;
  const fewestHints =
    next.hints != null && (prev.fewestHints == null || next.hints < prev.fewestHints)
      ? next.hints
      : prev.fewestHints;
  return { bestTimeMs, fewestGuesses, fewestHints };
}

export type RecentPlay = {
  gameId: string;
  name: string;
  href: string;
  label: string;
  finished: boolean;
  at: number;
};

export function pickContinue(plays: readonly RecentPlay[]): RecentPlay | null {
  let best: RecentPlay | null = null;
  for (const play of plays) {
    if (play.finished) continue;
    if (!best || play.at > best.at) best = play;
  }
  return best;
}

export function pushRecent(
  plays: readonly RecentPlay[],
  next: RecentPlay,
  limit = 5,
): RecentPlay[] {
  const rest = plays.filter((play) => play.href !== next.href);
  return [next, ...rest].slice(0, limit);
}

export function shiftIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function consecutiveWeekStreak(weekStarts: readonly string[], currentWeek: string): number {
  const set = new Set(weekStarts);
  let count = 0;
  let cursor = currentWeek;
  while (set.has(cursor)) {
    count += 1;
    cursor = shiftIso(cursor, -7);
  }
  return count;
}

export type CatalogueSort = 'unsolved' | 'newest' | 'difficulty';

const DIFF_RANK: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

export function sortCatalogue<T extends { id: number; difficulty: string; token: string }>(
  items: readonly T[],
  sort: CatalogueSort,
  solved: (token: string) => boolean,
): T[] {
  const copy = [...items];
  if (sort === 'newest') {
    copy.sort((a, b) => b.id - a.id);
    return copy;
  }
  if (sort === 'difficulty') {
    copy.sort(
      (a, b) => (DIFF_RANK[a.difficulty] ?? 9) - (DIFF_RANK[b.difficulty] ?? 9) || a.id - b.id,
    );
    return copy;
  }
  copy.sort((a, b) => Number(solved(a.token)) - Number(solved(b.token)) || a.id - b.id);
  return copy;
}

export function formatMsShort(ms: number | null): string {
  if (ms == null) return '-';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const REDUCED_DATA_KEY = 'encore:reduced-data';
export const RECENT_PLAYS_KEY = 'encore:recent-plays';
export const HOME_VISITED_KEY = 'encore:home-visited';
export const LAST_VISIT_KEY = 'encore:whats-new:last-visit-at';
export const SWEEP_KEY = 'encore:family-sweeps';
export const TIMER_KEY = 'encore:show-timer';
export const LADDER_GREY_KEY = 'encore:glyph-ladder-grey';
export const LADDER_WEEKS_KEY = 'encore:glyph-ladder-weeks';

export function readJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function rememberRecent(play: RecentPlay): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const current = readJson<RecentPlay[]>(localStorage.getItem(RECENT_PLAYS_KEY), []);
    localStorage.setItem(RECENT_PLAYS_KEY, JSON.stringify(pushRecent(current, play)));
  } catch {
    /* ignore */
  }
}

export function playUiClick(enabled?: boolean): void {
  if (typeof window === 'undefined') return;
  const allowed =
    enabled ??
    (() => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || !key.startsWith('encore:')) continue;
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          if (/"soundsEnabled"\s*:\s*true/.test(raw) || /"sound"\s*:\s*true/.test(raw)) return true;
        }
      } catch {
        return false;
      }
      return false;
    })();
  if (!allowed) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  const audio = new AC();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.value = 520;
  gain.gain.value = 0.02;
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.04);
  window.setTimeout(() => void audio.close(), 120);
}
