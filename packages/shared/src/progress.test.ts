import { describe, expect, it } from 'vitest';
import {
  emptyCatalogueProgress,
  mergeCatalogueProgress,
  pickPlayStateWinner,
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
