import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { dailyAttempt, dailyIndexKey } from './daily-index.js';
import { generateSummit, resolveChallengeVersion, summitAttempt } from './generate.js';
import INDEX from './generated/daily-index.json' with { type: 'json' };
import { summitContent } from './registry/content.js';

const entries = Object.entries(
  (INDEX as Record<string, Record<string, number>>)[dailyIndexKey('summit', 1)] ?? {},
);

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
