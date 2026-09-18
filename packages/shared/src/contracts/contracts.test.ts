import { describe, expect, it } from 'vitest';
import {
  archiveResponseSchema,
  completePlayRequestSchema,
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
