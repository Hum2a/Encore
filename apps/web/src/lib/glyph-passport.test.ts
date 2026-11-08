import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PASSPORT_GAME_IDS,
  PASSPORT_STORAGE_KEY,
  isPassportGameId,
  loadPassportStore,
  mergePassportClears,
  passportShortName,
  passportSnapshot,
  passportStampsFromPlayStates,
  recordPassportClear,
  utcWeekDates,
  utcWeekStartIso,
} from './glyph-passport.js';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('utc week helpers', () => {
  it('starts weeks on Monday UTC', () => {
    // 2026-10-16 is Friday
    expect(utcWeekStartIso('2026-10-16')).toBe('2026-10-12');
    expect(utcWeekDates('2026-10-16')).toEqual([
      '2026-10-12',
      '2026-10-13',
      '2026-10-14',
      '2026-10-15',
      '2026-10-16',
      '2026-10-17',
      '2026-10-18',
    ]);
    // Sunday belongs to the week that started the prior Monday
    expect(utcWeekStartIso('2026-10-18')).toBe('2026-10-12');
    // Monday
    expect(utcWeekStartIso('2026-10-12')).toBe('2026-10-12');
  });
});

describe('passport identity', () => {
  it('covers Duo through Octo and skips classic', () => {
    expect(PASSPORT_GAME_IDS).toHaveLength(7);
    expect(isPassportGameId('glyph')).toBe(false);
    expect(isPassportGameId('glyph-duo')).toBe(true);
    expect(isPassportGameId('glyph-octo')).toBe(true);
    expect(passportShortName('glyph-duo')).toBe('Duo');
    expect(passportShortName('glyph-octo')).toBe('Octo');
  });
});

describe('localStorage passport', () => {
  it('records clears and builds a week snapshot', () => {
    recordPassportClear('glyph-duo', '2026-10-13');
    recordPassportClear('glyph-trio', '2026-10-16');
    recordPassportClear('glyph', '2026-10-16'); // ignored
    expect(store.has(PASSPORT_STORAGE_KEY)).toBe(true);
    const snap = passportSnapshot('2026-10-16');
    expect(snap.weekStart).toBe('2026-10-12');
    expect(snap.clearedCount).toBe(2);
    expect(snap.total).toBe(7);
    expect(snap.complete).toBe(false);
    expect(snap.slots.find((s) => s.gameId === 'glyph-duo')?.cleared).toBe(true);
    expect(snap.slots.find((s) => s.gameId === 'glyph-hex')?.cleared).toBe(false);
  });

  it('merges IDB stamps and prunes outside the week', () => {
    recordPassportClear('glyph-duo', '2026-10-01'); // prior week
    mergePassportClears(
      [
        { gameId: 'glyph-quad', date: '2026-10-14' },
        { gameId: 'glyph-duo', date: '2026-10-15' },
      ],
      '2026-10-16',
    );
    const loaded = loadPassportStore();
    expect(loaded.clears['glyph-duo']).toEqual(['2026-10-15']);
    expect(loaded.clears['glyph-quad']).toEqual(['2026-10-14']);
    expect(passportSnapshot('2026-10-16').clearedCount).toBe(2);
  });
});

describe('passportStampsFromPlayStates', () => {
  it('keeps won dailies in the UTC week only', () => {
    const stamps = passportStampsFromPlayStates(
      [
        {
          key: 'glyph-duo:daily:2026-10-15:easy',
          value: { date: '2026-10-15', playState: { status: 'won' } },
        },
        {
          key: 'glyph-trio:daily:2026-10-15:easy',
          value: { date: '2026-10-15', playState: { status: 'lost' } },
        },
        {
          key: 'glyph:daily:2026-10-15:easy',
          value: { date: '2026-10-15', playState: { status: 'won' } },
        },
        {
          key: 'glyph-hex:daily:2026-10-01:easy',
          value: { date: '2026-10-01', playState: { status: 'won' } },
        },
        {
          key: 'glyph-sept:practice',
          value: { playState: { status: 'won' } },
        },
      ],
      '2026-10-16',
    );
    expect(stamps).toEqual([{ gameId: 'glyph-duo', date: '2026-10-15' }]);
  });
});
