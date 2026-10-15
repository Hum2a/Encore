import { describe, expect, it } from 'vitest';
import {
  catalogueCompletionSchema,
  emptyCatalogueProgress,
  mergeCatalogueProgress,
  pickPlayStateWinner,
  playStateRecordSchema,
} from './progress.js';

describe('mergeCatalogueProgress', () => {
  it('unions tokens and keeps best time', () => {
    const a = emptyCatalogueProgress();
    a.completed.t1 = { completedAt: '2026-01-02T00:00:00.000Z', bestTimeMs: 5000 };
    a.bonus = [{ token: 'b1', difficulty: 'easy', createdAt: '2026-01-01T00:00:00.000Z' }];
    const b = emptyCatalogueProgress();
    b.completed.t1 = { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 3000 };
    b.completed.t2 = { completedAt: '2026-01-03T00:00:00.000Z', bestTimeMs: 1000 };
    b.bonus = [{ token: 'b1', difficulty: 'easy', createdAt: '2026-01-01T00:00:00.000Z' }];
    const m = mergeCatalogueProgress(a, b);
    expect(m.completed.t1).toEqual({
      completedAt: '2026-01-01T00:00:00.000Z',
      bestTimeMs: 3000,
    });
    expect(m.completed.t2?.bestTimeMs).toBe(1000);
    expect(m.bonus).toHaveLength(1);
  });

  it('keeps the best battle score when present', () => {
    const a = emptyCatalogueProgress();
    a.completed.t1 = {
      completedAt: '2026-01-01T00:00:00.000Z',
      bestTimeMs: 5000,
      bestBattleScore: 720,
    };
    const b = emptyCatalogueProgress();
    b.completed.t1 = {
      completedAt: '2026-01-02T00:00:00.000Z',
      bestTimeMs: 6000,
      bestBattleScore: 810,
    };
    expect(mergeCatalogueProgress(a, b).completed.t1?.bestBattleScore).toBe(810);
  });
});

describe('pickPlayStateWinner', () => {
  it('prefers higher progressScore', () => {
    expect(
      pickPlayStateWinner(
        { progressScore: 3, updatedAt: '2026-01-02T00:00:00.000Z', payload: {} },
        { progressScore: 10, updatedAt: '2026-01-01T00:00:00.000Z', payload: {} },
      ),
    ).toBe('b');
  });

  it('ties break on newer updatedAt', () => {
    expect(
      pickPlayStateWinner(
        { progressScore: 5, updatedAt: '2026-01-01T00:00:00.000Z', payload: {} },
        { progressScore: 5, updatedAt: '2026-01-02T00:00:00.000Z', payload: {} },
      ),
    ).toBe('b');
  });
});

describe('progress schema coercion', () => {
  it('rounds float bestTimeMs and progressScore', () => {
    expect(
      catalogueCompletionSchema.parse({
        completedAt: '2026-01-01T00:00:00.000Z',
        bestTimeMs: 1234.7,
      }).bestTimeMs,
    ).toBe(1235);
    const ps = playStateRecordSchema.parse({
      storageKey: 'stitch:daily',
      payload: { puzzle: {}, playState: {}, difficulty: 'easy', elapsedMs: 10.2 },
      progressScore: 3.6,
    });
    expect(ps.progressScore).toBe(4);
    expect(ps.payload.elapsedMs).toBe(10);
  });

  it('keeps the save date and seed so another device can restore a daily', () => {
    const ps = playStateRecordSchema.parse({
      storageKey: 'summit:daily:2026-11-01:medium',
      payload: {
        puzzle: {},
        playState: {},
        difficulty: 'medium',
        elapsedMs: 0,
        date: '2026-11-01',
        seed: 'abc',
      },
      progressScore: 0,
    });
    expect(ps.payload.date).toBe('2026-11-01');
    expect(ps.payload.seed).toBe('abc');
  });
});
