import { GLYPH_PRESETS, type GlyphPresetId } from '@encore/game-glyph';
import { addUtcDays, utcTodayIso } from './play-state-db.js';

/** Duo…Octo only - classic Glyph is outside the family passport. */
export const PASSPORT_PRESET_IDS: readonly GlyphPresetId[] = [
  'duo',
  'trio',
  'quad',
  'quint',
  'hex',
  'sept',
  'octo',
] as const;

export const PASSPORT_GAME_IDS: readonly string[] = PASSPORT_PRESET_IDS.map(
  (id) => GLYPH_PRESETS[id].gameId,
);

export const PASSPORT_STORAGE_KEY = 'encore:glyph-passport';

const PASSPORT_VERSION = 1;

export interface PassportClearStamp {
  readonly gameId: string;
  readonly date: string;
}

export interface PassportSlot {
  readonly gameId: string;
  readonly shortName: string;
  readonly cleared: boolean;
  /** Most recent clear ISO date in the window, if any. */
  readonly clearedOn: string | null;
}

export interface PassportSnapshot {
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly today: string;
  readonly clearedCount: number;
  readonly total: number;
  readonly complete: boolean;
  readonly slots: readonly PassportSlot[];
}

interface PassportStore {
  version: number;
  /** ISO dates of daily wins, keyed by passport gameId. */
  clears: Record<string, string[]>;
}

const GAME_ID_SET = new Set(PASSPORT_GAME_IDS);

export function isPassportGameId(gameId: string): boolean {
  return GAME_ID_SET.has(gameId);
}

export function passportShortName(gameId: string): string {
  const preset = Object.values(GLYPH_PRESETS).find((p) => p.gameId === gameId);
  if (!preset) return gameId;
  return preset.displayName.replace(/^Glyph\s+/i, '') || preset.displayName;
}

/** Monday (UTC) of the ISO week that contains `isoDate`. */
export function utcWeekStartIso(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = d.getUTCDay(); // 0 Sun .. 6 Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + mondayOffset);
  return d.toISOString().slice(0, 10);
}

/** Seven UTC dates Mon…Sun for the week containing `isoDate`. */
export function utcWeekDates(isoDate: string): string[] {
  const start = utcWeekStartIso(isoDate);
  return Array.from({ length: 7 }, (_, i) => addUtcDays(start, i));
}

function emptyStore(): PassportStore {
  return { version: PASSPORT_VERSION, clears: {} };
}

function normalizeDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  const out: string[] = [];
  for (const d of dates) {
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !out.includes(d)) {
      out.push(d);
    }
  }
  return out.sort();
}

export function loadPassportStore(): PassportStore {
  try {
    const raw = JSON.parse(localStorage.getItem(PASSPORT_STORAGE_KEY) ?? 'null') as unknown;
    if (!raw || typeof raw !== 'object') return emptyStore();
    const clearsRaw = (raw as PassportStore).clears;
    if (!clearsRaw || typeof clearsRaw !== 'object') return emptyStore();
    const clears: Record<string, string[]> = {};
    for (const gameId of PASSPORT_GAME_IDS) {
      clears[gameId] = normalizeDates((clearsRaw as Record<string, unknown>)[gameId]);
    }
    return { version: PASSPORT_VERSION, clears };
  } catch {
    return emptyStore();
  }
}

function pruneToWeek(store: PassportStore, weekDates: ReadonlySet<string>): PassportStore {
  const clears: Record<string, string[]> = {};
  for (const gameId of PASSPORT_GAME_IDS) {
    clears[gameId] = (store.clears[gameId] ?? []).filter((d) => weekDates.has(d));
  }
  return { version: PASSPORT_VERSION, clears };
}

export function savePassportStore(store: PassportStore, weekIso = utcTodayIso()): void {
  const week = new Set(utcWeekDates(weekIso));
  const pruned = pruneToWeek(store, week);
  try {
    localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // private mode: in-memory snapshot still works for this session
  }
}

/** Record a daily win for the passport (Duo…Octo only). */
export function recordPassportClear(gameId: string, isoDate: string): void {
  if (!isPassportGameId(gameId)) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
  const store = loadPassportStore();
  const list = store.clears[gameId] ?? [];
  if (!list.includes(isoDate)) {
    store.clears[gameId] = [...list, isoDate].sort();
  }
  savePassportStore(store, isoDate);
}

/**
 * Merge clear stamps (e.g. from IndexedDB daily saves) into localStorage.
 * Returns the updated store.
 */
export function mergePassportClears(stamps: readonly PassportClearStamp[]): PassportStore {
  const store = loadPassportStore();
  let today = utcTodayIso();
  for (const stamp of stamps) {
    if (!isPassportGameId(stamp.gameId)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(stamp.date)) continue;
    today = stamp.date > today ? stamp.date : today;
    const list = store.clears[stamp.gameId] ?? [];
    if (!list.includes(stamp.date)) {
      store.clears[stamp.gameId] = [...list, stamp.date].sort();
    }
  }
  savePassportStore(store, today);
  return store;
}

/**
 * Build a week passport from a store (defaults to localStorage).
 * A slot is cleared when that preset has at least one daily win in the UTC week.
 */
export function passportSnapshot(
  today = utcTodayIso(),
  store: PassportStore = loadPassportStore(),
): PassportSnapshot {
  const weekDates = utcWeekDates(today);
  const weekSet = new Set(weekDates);
  const weekStart = weekDates[0]!;
  const weekEnd = weekDates[6]!;
  const slots: PassportSlot[] = PASSPORT_GAME_IDS.map((gameId) => {
    const inWeek = (store.clears[gameId] ?? []).filter((d) => weekSet.has(d));
    const clearedOn = inWeek.length > 0 ? inWeek[inWeek.length - 1]! : null;
    return {
      gameId,
      shortName: passportShortName(gameId),
      cleared: clearedOn != null,
      clearedOn,
    };
  });
  const clearedCount = slots.filter((s) => s.cleared).length;
  return {
    weekStart,
    weekEnd,
    today,
    clearedCount,
    total: slots.length,
    complete: clearedCount === slots.length,
    slots,
  };
}

const DAILY_KEY_RE = /^(.+):daily:(\d{4}-\d{2}-\d{2}):(.+)$/;

/** Extract passport clear stamps from IndexedDB play-state rows. */
export function passportStampsFromPlayStates(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  weekIso = utcTodayIso(),
): PassportClearStamp[] {
  const weekSet = new Set(utcWeekDates(weekIso));
  const out: PassportClearStamp[] = [];
  for (const row of rows) {
    const m = DAILY_KEY_RE.exec(row.key);
    if (!m) continue;
    const gameId = m[1]!;
    const date = m[2]!;
    if (!isPassportGameId(gameId) || !weekSet.has(date)) continue;
    const value = row.value as { playState?: { status?: string }; date?: string } | null;
    if (!value?.playState || value.playState.status !== 'won') continue;
    if (value.date && value.date !== date) continue;
    out.push({ gameId, date });
  }
  return out;
}
