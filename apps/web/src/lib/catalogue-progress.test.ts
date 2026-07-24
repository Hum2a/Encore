import { describe, expect, it } from 'vitest';
import {
  curatedClearedCount,
  endlessUnlocked,
  progressKey,
  type CatalogueProgress,
} from './catalogue-progress.js';

describe('catalogue-progress helpers', () => {
  it('builds progress keys', () => {
    expect(progressKey('stitch', 'stitch-v2')).toBe('stitch:stitch-v2');
  });

  it('counts curated clears only', () => {
    const progress: CatalogueProgress = {
      completed: {
        'stitch-cat-v2-easy-0000': { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 1000 },
        'bonus-uuid': { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 2000 },
      },
      bonus: [{ token: 'bonus-uuid', difficulty: 'medium', createdAt: '2026-01-01T00:00:00.000Z' }],
    };
    expect(
      curatedClearedCount(progress, ['stitch-cat-v2-easy-0000', 'stitch-cat-v2-easy-0001']),
    ).toBe(1);
  });

  it('unlocks endless only at full curated clear', () => {
    expect(endlessUnlocked(999, 1000)).toBe(false);
    expect(endlessUnlocked(1000, 1000)).toBe(true);
    expect(endlessUnlocked(0, 0)).toBe(false);
  });
});
