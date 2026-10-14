import { describe, expect, it } from 'vitest';
import {
  archiveResponseSchema,
  completePlayRequestSchema,
  leaderboardBoardSchema,
  leaderboardResponseSchema,
  SUMMIT_SCORE_BUCKETS,
  summitDayStatsSchema,
  healthResponseSchema,
  playRequestSchema,
  sessionResponseSchema,
  shareResponseSchema,
  startPlayRequestSchema,
  statsResponseSchema,
} from './index.js';

describe('API contracts', () => {
  it('parses health response', () => {
    expect(healthResponseSchema.parse({ ok: true })).toEqual({ ok: true });
  });

  it('parses session response', () => {
    const payload = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      createdAt: '2026-07-07T12:00:00.000Z',
      accountsEnabled: false,
    };
    expect(sessionResponseSchema.parse(payload)).toEqual(payload);
  });

  it('parses start play request', () => {
    const payload = {
      gameId: 'stitch',
      mode: 'daily' as const,
      difficulty: 'medium' as const,
      date: '2026-07-07',
    };
    expect(startPlayRequestSchema.parse(payload)).toEqual(payload);
  });

  it('parses complete play request', () => {
    const payload = {
      playId: '550e8400-e29b-41d4-a716-446655440001',
      status: 'completed' as const,
      elapsedMs: 42_000,
    };
    expect(completePlayRequestSchema.parse(payload)).toEqual(payload);
  });

  it('accepts an optional Summit battle payload on complete and fail', () => {
    const battle = {
      journal: { v: 1, actions: [] },
      outcome: 'lost' as const,
      left: 0,
      hpPermille: 0,
      turns: 14,
      redKos: 3,
      forfeited: true,
      switches: 2,
      engineVersion: '@pkmn/sim@0.10.11',
      contentVersion: 1,
    };
    const payload = {
      playId: '550e8400-e29b-41d4-a716-446655440001',
      status: 'failed' as const,
      elapsedMs: 42_000,
      battle,
    };
    expect(completePlayRequestSchema.parse(payload)).toEqual(payload);
    expect(
      playRequestSchema.parse({ action: 'fail', playId: payload.playId, battle }),
    ).toMatchObject({ battle: { redKos: 3 } });
    for (const bad of [{ left: 7 }, { hpPermille: 1001 }, { redKos: 7 }]) {
      expect(() =>
        completePlayRequestSchema.parse({ ...payload, battle: { ...battle, ...bad } }),
      ).toThrow();
    }
    // A client score is not part of the contract (the server computes it).
    expect(
      completePlayRequestSchema.parse({ ...payload, battle: { ...battle, score: 999 } }).battle,
    ).not.toHaveProperty('score');
  });

  it('parses Summit battle boards, entries and day stats', () => {
    expect(leaderboardBoardSchema.parse('battle_season')).toBe('battle_season');
    expect(
      leaderboardResponseSchema.parse({
        board: 'battle_season',
        scope: 'global',
        gameId: 'summit',
        difficulty: 'medium',
        date: '2026-11-02',
        month: '2026-11',
        entries: [
          {
            rank: 1,
            userId: '550e8400-e29b-41d4-a716-446655440002',
            displayName: 'Ash',
            seasonPoints: 1700,
            daysPlayed: 2,
            wins: 2,
          },
        ],
        viewerRank: null,
      }).month,
    ).toBe('2026-11');
    const stats = {
      gameId: 'summit',
      date: '2026-11-02',
      available: true,
      closed: false,
      plays: 3,
      wins: 1,
      scoreBuckets: Array.from({ length: SUMMIT_SCORE_BUCKETS }, () => 0),
      leadHistogram: { snorlax: 2 },
      leadWins: { snorlax: 1 },
      avgTurns: 18.3,
      viewer: { score: 736, outcome: 'won' as const, percentile: 66.7, rank: 1 },
    };
    expect(summitDayStatsSchema.parse(stats)).toEqual(stats);
    const older: Partial<typeof stats> = { ...stats };
    delete older.leadWins;
    delete older.avgTurns;
    expect(summitDayStatsSchema.parse(older)).toMatchObject({ leadWins: {}, avgTurns: null });
    expect(() => summitDayStatsSchema.parse({ ...stats, scoreBuckets: [1] })).toThrow();
  });

  it('parses stats response', () => {
    const payload = {
      gameId: 'stitch',
      plays: 10,
      wins: 8,
      winRate: 0.8,
      bestTimeMs: 30_000,
      currentStreak: 3,
      maxStreak: 5,
    };
    expect(statsResponseSchema.parse(payload)).toEqual(payload);
    expect(
      statsResponseSchema.parse({ ...payload, guessHistogram: [2, 4, 1] }).guessHistogram,
    ).toEqual([2, 4, 1]);
  });

  it('parses archive response', () => {
    const payload = {
      gameId: 'stitch',
      entries: [
        { date: '2026-07-01', difficulty: 'easy' as const, completed: true, elapsedMs: 50_000 },
      ],
    };
    expect(archiveResponseSchema.parse(payload)).toEqual(payload);
  });

  it('parses share response', () => {
    const payload = {
      playId: '550e8400-e29b-41d4-a716-446655440002',
      gameId: 'stitch',
      mode: 'daily' as const,
      difficulty: 'hard' as const,
      date: '2026-07-07',
      seed: 'stitch:daily:2026-07-07:hard',
      elapsedMs: 60_000,
      shareUrl: 'https://encore.example/share/abc',
    };
    expect(shareResponseSchema.parse(payload)).toEqual(payload);
  });

  it('parses play request union', () => {
    expect(
      playRequestSchema.parse({
        action: 'start',
        gameId: 'stub',
        mode: 'daily',
        difficulty: 'medium',
        date: '2026-07-07',
      }),
    ).toMatchObject({ action: 'start', gameId: 'stub' });
  });

  it('rejects invalid payloads', () => {
    expect(() => healthResponseSchema.parse({ ok: false })).toThrow();
    expect(() =>
      startPlayRequestSchema.parse({ gameId: '', mode: 'daily', difficulty: 'easy' }),
    ).toThrow();
  });
});
