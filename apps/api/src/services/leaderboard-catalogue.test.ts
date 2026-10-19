import { describe, expect, it } from 'vitest';
import { catalogVersionForToken, parseCuratedCatalogueSeed } from './leaderboard.js';

describe('curated catalogue seed parsing', () => {
  it('recognizes only versioned Kinship catalogue seeds', () => {
    expect(parseCuratedCatalogueSeed('kinship:practice:kinship-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'kinship-v1',
      token: 'kinship-cat-v1-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('kinship:practice:random')).toBeNull();
    expect(parseCuratedCatalogueSeed('kinship:practice:kinship-cat-v2-easy-0000')).toBeNull();
    expect(catalogVersionForToken('kinship-cat-v1-hard-0000')).toBe('kinship-v1');
    expect(parseCuratedCatalogueSeed('grove:practice:grove-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'grove-v1',
      token: 'grove-cat-v1-easy-0000',
    });
    expect(catalogVersionForToken('grove-cat-v1-medium-0003')).toBe('grove-v1');
  });
  it('recognizes versioned Parlance catalogue replays', () => {
    expect(parseCuratedCatalogueSeed('parlance:practice:parlance-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'parlance-v1',
      token: 'parlance-cat-v1-easy-0000',
    });
    expect(catalogVersionForToken('parlance-cat-v1-hard-0003')).toBe('parlance-v1');
    expect(parseCuratedCatalogueSeed('parlance:practice:random')).toBeNull();
    expect(parseCuratedCatalogueSeed('parlance:practice:parlance-cat-v2-easy-0000')).toBeNull();
  });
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
    expect(parseCuratedCatalogueSeed('glyph:practice:glyph-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'glyph-v1',
      token: 'glyph-cat-v1-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('glyph-duo:practice:glyph-duo-cat-v1-medium-0003')).toEqual({
      catalogVersion: 'glyph-duo-v1',
      token: 'glyph-duo-cat-v1-medium-0003',
    });
    expect(parseCuratedCatalogueSeed('glyph-octo:practice:glyph-octo-cat-v2-easy-0000')).toEqual({
      catalogVersion: 'glyph-octo-v2',
      token: 'glyph-octo-cat-v2-easy-0000',
    });
  });

  it('rejects non-curated practice tokens', () => {
    expect(parseCuratedCatalogueSeed('quilt:practice:random-uuid')).toBeNull();
    expect(parseCuratedCatalogueSeed('stitch:daily:2026-07-24:easy')).toBeNull();
  });

  it('maps token prefixes to catalogue versions', () => {
    expect(catalogVersionForToken('quilt-cat-v1-medium-0003')).toBe('quilt-v1');
    expect(catalogVersionForToken('glyph-cat-v1-easy-0000')).toBe('glyph-v1');
    expect(catalogVersionForToken('glyph-duo-cat-v1-easy-0000')).toBe('glyph-duo-v1');
    expect(catalogVersionForToken('glyph-octo-cat-v2-easy-0000')).toBe('glyph-octo-v2');
    expect(catalogVersionForToken('nope')).toBeNull();
  });
});
