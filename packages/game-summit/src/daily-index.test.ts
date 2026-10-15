import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import {
  dailyAttempt,
  dailyIndexKey,
  decodeDailyIndex,
  encodeDailyIndex,
  type CompactDailyIndex,
} from './daily-index.js';
import { generateSummit, resolveChallengeVersion, summitAttempt } from './generate.js';
import INDEX from './generated/daily-index.json' with { type: 'json' };
import { summitContent } from './registry/content.js';

const decoded = decodeDailyIndex(INDEX as CompactDailyIndex);
const entries = Object.entries(decoded[dailyIndexKey('summit', 1)] ?? {});

describe('pre-validated daily index', () => {
  it('pins a year of official dailies from launch, append-only and in range', () => {
    expect(entries.length).toBeGreaterThanOrEqual(365);
    expect(entries[0]![0]).toBe('2026-11-01');
    for (const [date, attempt] of entries) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isInteger(attempt) && attempt >= 0 && attempt < 32).toBe(true);
    }
  });

  it('makes official dailies use the pinned attempt', () => {
    for (const [date, attempt] of entries.slice(0, 30)) {
      const challenge = resolveChallengeVersion(summitContent, 'summit', date);
      const seed = dailySeed('summit', date, 'medium');
      expect(dailyAttempt('summit', challenge.version, date)).toBe(attempt);
      expect(generateSummit(summitContent, 'summit', seed, date).puzzle).toEqual(
        summitAttempt(summitContent, challenge, seed, attempt).puzzle,
      );
    }
  });

  it('leaves other seeds and unindexed dates to the static checks', () => {
    const [date] = entries[0]!;
    const practice = generateSummit(summitContent, 'summit', 'some-practice-seed', date);
    expect(practice.balance.passed || practice.attempt === 31).toBe(true);
    expect(dailyAttempt('summit', 1, '2099-01-01')).toBeUndefined();
    const far = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', '2099-01-01', 'medium'),
      '2099-01-01',
    );
    expect(far.balance.passed).toBe(true);
  });
});

describe('compact daily index format', () => {
  it('round-trips, with gaps for days that have no entry', () => {
    const map = { 'summit-x@1': { '2026-11-02': 3, '2026-11-03': 31, '2026-11-09': 0 } };
    const raw = encodeDailyIndex(map);
    expect(raw).toEqual({ 'summit-x@1': { from: '2026-11-02', attempts: '3v.....0' } });
    expect(decodeDailyIndex(raw)).toEqual(map);
    expect(encodeDailyIndex(decoded)).toEqual(INDEX);
    expect(() => encodeDailyIndex({ k: { '2026-11-01': 32 } })).toThrow();
  });

  it('pins weekly challenges only on their days', () => {
    const lance = decoded[dailyIndexKey('summit-lance', 1)] ?? {};
    expect(lance['2026-11-03']).toBeDefined();
    expect(lance['2026-11-10']).toBeUndefined();
    expect(dailyAttempt('summit-lance', 1, '2026-11-10')).toBeUndefined();
  });
});
