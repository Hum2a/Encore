import { describe, expect, it } from 'vitest';
import {
  addUtcDays,
  dailyPlayStateKey,
  isCurrentDatedSave,
  isLegacyUndatedDailyKey,
  playStateKey,
  utcTodayIso,
} from './play-state-db.js';

describe('daily play-state keys', () => {
  it('includes UTC date and difficulty', () => {
    expect(dailyPlayStateKey('stitch', '2026-09-19', 'easy')).toBe(
      'stitch:daily:2026-09-19:easy',
    );
    expect(dailyPlayStateKey('glyph-duo', '2026-09-19', 'hard')).toBe(
      'glyph-duo:daily:2026-09-19:hard',
    );
    expect(playStateKey('stitch', 'daily')).not.toBe(
      dailyPlayStateKey('stitch', '2026-09-19', 'easy'),
    );
  });

  it('treats undated :daily keys as legacy', () => {
    expect(isLegacyUndatedDailyKey('stitch:daily')).toBe(true);
    expect(isLegacyUndatedDailyKey('glyph-duo:daily')).toBe(true);
    expect(isLegacyUndatedDailyKey('stitch:daily:2026-09-19:easy')).toBe(false);
    expect(isLegacyUndatedDailyKey('stitch:archive:2026-09-19')).toBe(false);
    expect(isLegacyUndatedDailyKey('stitch:practice:tok')).toBe(false);
  });

  it('rejects restores with missing or mismatched date', () => {
    expect(
      isCurrentDatedSave({ difficulty: 'easy' }, '2026-09-19', 'easy', { requireDate: true }),
    ).toBe(false);
    expect(
      isCurrentDatedSave({ date: '2026-09-18', difficulty: 'easy' }, '2026-09-19', 'easy'),
    ).toBe(false);
    expect(
      isCurrentDatedSave({ date: '2026-09-19', difficulty: 'medium' }, '2026-09-19', 'easy'),
    ).toBe(false);
    expect(
      isCurrentDatedSave({ date: '2026-09-19', difficulty: 'easy' }, '2026-09-19', 'easy'),
    ).toBe(true);
    expect(
      isCurrentDatedSave({ difficulty: 'easy' }, '2026-09-19', 'easy'),
    ).toBe(true);
  });

  it('shifts UTC calendar days', () => {
    expect(addUtcDays('2026-09-19', 1)).toBe('2026-09-20');
    expect(addUtcDays('2026-09-01', -1)).toBe('2026-08-31');
    expect(utcTodayIso(new Date('2026-09-19T23:30:00.000Z'))).toBe('2026-09-19');
  });
});
