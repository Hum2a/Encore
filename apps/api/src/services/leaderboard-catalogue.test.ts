import { describe, expect, it } from 'vitest';
import { catalogVersionForToken, parseCuratedCatalogueSeed } from './leaderboard.js';

describe('curated catalogue seed parsing', () => {
  it('parses stitch / weave / quilt practice seeds', () => {
    expect(parseCuratedCatalogueSeed('stitch:practice:stitch-cat-v2-easy-0000')).toEqual({
      catalogVersion: 'stitch-v2',
      token: 'stitch-cat-v2-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('weave:practice:weave-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'weave-v1',
      token: 'weave-cat-v1-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('quilt:practice:quilt-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'quilt-v1',
      token: 'quilt-cat-v1-easy-0000',
    });
  });

  it('rejects non-curated practice tokens', () => {
    expect(parseCuratedCatalogueSeed('quilt:practice:random-uuid')).toBeNull();
    expect(parseCuratedCatalogueSeed('stitch:daily:2026-07-24:easy')).toBeNull();
  });

  it('maps token prefixes to catalogue versions', () => {
    expect(catalogVersionForToken('quilt-cat-v1-medium-0003')).toBe('quilt-v1');
    expect(catalogVersionForToken('nope')).toBeNull();
  });
});
