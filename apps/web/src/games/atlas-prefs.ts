import {
  COUNTRIES,
  getCountry,
  searchCountries,
  type AtlasCountry,
  type GuessFeedback,
} from '@encore/game-atlas';
import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'encore:atlas-prefs';
const WEEK_KEY = 'encore:atlas-practice-week';
export const ATLAS_COACH_KEY = 'encore:atlas-coach';

/** Border-scale misses, then a regional band, then everything farther. */
export const NEIGHBOURING_MAX_KM = 250;
export const SAME_REGION_MAX_KM = 4_000;

export const ATLAS_CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'Oceania',
  'South America',
] as const;

export type AtlasContinent = (typeof ATLAS_CONTINENTS)[number];
export type DistanceBand = 'neighbouring' | 'same region' | 'far';
export type HeatStep = 1 | 2 | 3 | 4 | 5;
export type CompassPoint = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

const COMPASS_POINTS: readonly CompassPoint[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export interface AtlasPrefs {
  readonly colourBlind: boolean;
  readonly distanceWords: boolean;
  readonly excludeWeekSolved: boolean;
}

const DEFAULTS: AtlasPrefs = {
  colourBlind: false,
  distanceWords: false,
  excludeWeekSolved: false,
};

function load(): AtlasPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<AtlasPrefs>;
    return {
      colourBlind: Boolean(parsed.colourBlind),
      distanceWords: Boolean(parsed.distanceWords),
      excludeWeekSolved: Boolean(parsed.excludeWeekSolved),
    };
  } catch {
    return DEFAULTS;
  }
}

function save(prefs: AtlasPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('encore:atlas-prefs'));
  } catch {
    /* private mode */
  }
}

export function useAtlasPrefs(): {
  prefs: AtlasPrefs;
  updatePrefs: (patch: Partial<AtlasPrefs>) => void;
  resetPrefs: () => void;
} {
  const [prefs, setPrefs] = useState(load);
  useEffect(() => {
    const refresh = () => setPrefs(load());
    window.addEventListener('encore:atlas-prefs', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('encore:atlas-prefs', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const updatePrefs = useCallback((patch: Partial<AtlasPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      save(next);
      return next;
    });
  }, []);
  const resetPrefs = useCallback(() => {
    save(DEFAULTS);
    setPrefs(DEFAULTS);
  }, []);
  return { prefs, updatePrefs, resetPrefs };
}

/** Map proximity 0..1 to a fill colour (standard heat or colour-blind steps). */
export function heatFill(proximity01: number, colourBlind: boolean, correct = false): string {
  if (correct) return colourBlind ? '#0072b2' : '#1a7a4c';
  const p = Math.max(0, Math.min(1, proximity01));
  const tone = colourBlind ? (heatStep(p) - 1) / 4 : p;
  if (colourBlind) {
    // Five labelled hues: blue (far) to yellow (near).
    const r = Math.round(40 + tone * 215);
    const g = Math.round(80 + tone * 160);
    const b = Math.round(180 - tone * 160);
    return `rgb(${r} ${g} ${b})`;
  }
  // Pale yellow to deep red.
  const r = Math.round(255);
  const g = Math.round(240 - tone * 200);
  const b = Math.round(200 - tone * 180);
  return `rgb(${r} ${g} ${b})`;
}

/** 1 is farthest, 5 is closest. */
export function heatStep(proximity01: number): HeatStep {
  const p = Math.max(0, Math.min(1, proximity01));
  if (p >= 0.8) return 5;
  if (p >= 0.6) return 4;
  if (p >= 0.4) return 3;
  if (p >= 0.2) return 2;
  return 1;
}

export function distanceBand(distanceKmValue: number): DistanceBand {
  if (distanceKmValue <= NEIGHBOURING_MAX_KM) return 'neighbouring';
  if (distanceKmValue <= SAME_REGION_MAX_KM) return 'same region';
  return 'far';
}

export function closestMiss(guesses: readonly GuessFeedback[]): GuessFeedback | null {
  let best: GuessFeedback | null = null;
  for (const guess of guesses) {
    if (guess.correct) continue;
    if (!best || guess.distanceKm < best.distanceKm) best = guess;
  }
  return best;
}

/** ISO week in UTC, matching the Encore day boundary. */
export function isoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil((utc.getTime() - yearStart.getTime()) / 86_400_000 / 7 + 1 / 7);
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

export function isAtlasPracticePath(pathname: string): boolean {
  return /\/practice\/?$/.test(pathname);
}

function weekStorageKey(gameId: string): string {
  return gameId === 'atlas' ? WEEK_KEY : `${WEEK_KEY}:${gameId}`;
}

export function readWeekSolved(now = new Date(), gameId = 'atlas'): readonly string[] {
  try {
    const raw = localStorage.getItem(weekStorageKey(gameId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { week?: string; ids?: unknown };
    if (parsed.week !== isoWeekKey(now) || !Array.isArray(parsed.ids)) return [];
    return parsed.ids.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function rememberWeekSolved(
  countryId: string,
  now = new Date(),
  gameId = 'atlas',
): readonly string[] {
  const ids = [...new Set([...readWeekSolved(now, gameId), countryId])];
  try {
    localStorage.setItem(weekStorageKey(gameId), JSON.stringify({ week: isoWeekKey(now), ids }));
    window.dispatchEvent(new CustomEvent('encore:atlas-week'));
  } catch {
    /* private mode */
  }
  return ids;
}

export function useWeekSolved(gameId = 'atlas'): readonly string[] {
  const [ids, setIds] = useState(() => readWeekSolved(new Date(), gameId));
  useEffect(() => {
    const refresh = () => setIds(readWeekSolved(new Date(), gameId));
    window.addEventListener('encore:atlas-week', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('encore:atlas-week', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [gameId]);
  return ids;
}

export function coachDismissed(): boolean {
  try {
    return localStorage.getItem(ATLAS_COACH_KEY) === '1';
  } catch {
    return true;
  }
}

export function dismissCoach(): void {
  try {
    localStorage.setItem(ATLAS_COACH_KEY, '1');
  } catch {
    /* private mode */
  }
}

export function filterCountrySuggestions(
  query: string,
  continent: string | null,
  exclude: ReadonlySet<string>,
  limit = 8,
): readonly AtlasCountry[] {
  if (!query.trim()) {
    if (!continent) return [];
    return COUNTRIES.filter((c) => c.continent === continent && !exclude.has(c.id)).slice(0, limit);
  }
  return searchCountries(query, 48)
    .filter((c) => !exclude.has(c.id) && (!continent || c.continent === continent))
    .slice(0, limit);
}

/** Initial great-circle bearing in degrees, 0 at north, clockwise. */
export function bearingDegrees(
  from: readonly [number, number],
  to: readonly [number, number],
): number {
  const [lon1, lat1] = from;
  const [lon2, lat2] = to;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function compassPoint(degrees: number): CompassPoint {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return COMPASS_POINTS[index]!;
}

export interface CompassMark {
  readonly countryId: string;
  readonly name: string;
  readonly point: CompassPoint;
  readonly correct: boolean;
}

export function compassMarks(
  guesses: readonly GuessFeedback[],
  targetId: string,
): readonly CompassMark[] {
  const target = getCountry(targetId);
  return guesses.map((guess) => {
    const country = getCountry(guess.countryId);
    const point = guess.correct
      ? 'N'
      : compassPoint(bearingDegrees(country.centroid, target.centroid));
    return {
      countryId: guess.countryId,
      name: country.name,
      point,
      correct: guess.correct,
    };
  });
}

/** Share lines. Country names appear only when `showNames` is set. */
export function atlasCompassShareText(
  guesses: readonly GuessFeedback[],
  targetId: string,
  showNames: boolean,
): string {
  const marks = compassMarks(guesses, targetId).filter((mark) => !mark.correct);
  const rose = marks
    .map((mark) => (showNames ? `${mark.point} ${mark.name}` : mark.point))
    .join(' ');
  const lines = ['Encore Atlas', rose || 'No misses'];
  return lines.join('\n');
}
