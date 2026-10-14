import { describe, expect, it } from 'vitest';
import { summitContent } from './content.js';
import { activeChallenges, isScheduledOn, resolveChallenge } from './schedule.js';
import { scheduleSchema, type Schedule } from './schemas.js';

const challenge = (id: string, version: number, schedule: Schedule) => ({ id, version, schedule });

describe('schedule resolver', () => {
  it('handles daily windows inclusively', () => {
    const daily: Schedule = { kind: 'daily', from: '2026-11-01', until: '2026-11-30' };
    expect(isScheduledOn(daily, '2026-10-31')).toBe(false);
    expect(isScheduledOn(daily, '2026-11-01')).toBe(true);
    expect(isScheduledOn(daily, '2026-11-30')).toBe(true);
    expect(isScheduledOn(daily, '2026-12-01')).toBe(false);
    expect(isScheduledOn({ kind: 'daily', from: '2026-11-01' }, '2099-01-01')).toBe(true);
  });

  it('handles UTC weekdays and explicit dates', () => {
    // 2026-11-02 is a Monday.
    const weekly: Schedule = { kind: 'weekly', from: '2026-11-01', weekdays: [1, 5] };
    expect(isScheduledOn(weekly, '2026-11-02')).toBe(true);
    expect(isScheduledOn(weekly, '2026-11-03')).toBe(false);
    expect(isScheduledOn(weekly, '2026-11-06')).toBe(true);
    const dates: Schedule = { kind: 'dates', dates: ['2026-12-25'] };
    expect(isScheduledOn(dates, '2026-12-25')).toBe(true);
    expect(isScheduledOn(dates, '2026-12-26')).toBe(false);
  });

  it('rejects malformed dates', () => {
    expect(() => isScheduledOn({ kind: 'daily', from: '2026-11-01' }, '2026-02-30')).toThrow();
    expect(() => isScheduledOn({ kind: 'daily', from: '2026-11-01' }, '20261101')).toThrow();
  });

  it('cuts a challenge over to a newer version without editing the old one', () => {
    const all = [
      challenge('summit', 1, { kind: 'daily', from: '2026-11-01' }),
      challenge('summit', 2, { kind: 'daily', from: '2027-01-01' }),
      challenge('summit-lance', 1, { kind: 'weekly', from: '2026-11-01', weekdays: [6] }),
    ];
    expect(resolveChallenge('summit', '2026-10-31', all)).toBeNull();
    expect(resolveChallenge('summit', '2026-12-31', all)?.version).toBe(1);
    expect(resolveChallenge('summit', '2027-01-01', all)?.version).toBe(2);
    // 2026-11-07 is a Saturday: both challenges run, sorted by id, one version each.
    expect(activeChallenges('2026-11-07', all).map((c) => `${c.id}@${c.version}`)).toEqual([
      'summit@1',
      'summit-lance@1',
    ]);
    expect(activeChallenges('2026-11-08', all).map((c) => c.id)).toEqual(['summit']);
  });

  it('schedules the shipped flagship challenge from launch day', () => {
    expect(summitContent.challengesOn('2026-10-31')).toEqual([]);
    expect(summitContent.challengeOn('summit', '2026-11-01')).toMatchObject({
      id: 'summit',
      version: 1,
      trainer: { id: 'red', version: 1 },
      pool: { id: 'gen3-classic', version: 1 },
      location: { id: 'mt-silver', version: 1 },
    });
  });
});

describe('rotation schedules (trainer of the week)', () => {
  const week = (slot: number) =>
    ({ kind: 'rotation', from: '2026-11-02', days: 7, slot, of: 4 }) as const;

  it('runs one block in every cycle', () => {
    expect(isScheduledOn(week(0), '2026-11-01')).toBe(false);
    expect(isScheduledOn(week(0), '2026-11-02')).toBe(true);
    expect(isScheduledOn(week(0), '2026-11-08')).toBe(true);
    expect(isScheduledOn(week(0), '2026-11-09')).toBe(false);
    expect(isScheduledOn(week(1), '2026-11-09')).toBe(true);
    expect(isScheduledOn(week(3), '2026-11-29')).toBe(true);
    expect(isScheduledOn(week(0), '2026-11-30')).toBe(true);
  });

  it('gives exactly one trainer each day across the cycle', () => {
    for (let d = 0; d < 56; d++) {
      const date = new Date(Date.UTC(2026, 10, 2 + d)).toISOString().slice(0, 10);
      expect([0, 1, 2, 3].filter((slot) => isScheduledOn(week(slot), date))).toHaveLength(1);
    }
  });

  it('rejects a slot outside the cycle', () => {
    expect(scheduleSchema.safeParse({ ...week(0), slot: 4 }).success).toBe(false);
    expect(scheduleSchema.safeParse(week(3)).success).toBe(true);
  });
});
