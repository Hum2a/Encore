import { describe, expect, it } from 'vitest';
import { dailySeed, practiceSeed, retrySeed } from './seeds.js';

describe('seeds', () => {
  it('formats dailySeed as game:daily:date:difficulty', () => {
    expect(dailySeed('stitch', '2026-09-19', 'easy')).toBe('stitch:daily:2026-09-19:easy');
    expect(dailySeed('glyph-octo', '2026-09-19', 'hard')).toBe(
      'glyph-octo:daily:2026-09-19:hard',
    );
  });

  it('formats practice and retry seeds', () => {
    expect(practiceSeed('quilt', 'tok-1')).toBe('quilt:practice:tok-1');
    expect(retrySeed('weave:daily:2026-09-19:easy', 2)).toBe(
      'weave:daily:2026-09-19:easy:retry:2',
    );
  });
});
