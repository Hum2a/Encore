import { describe, expect, it } from 'vitest';
import { catalogVersionForToken, parseCuratedCatalogueSeed } from './leaderboard.js';

describe('curated catalogue seed parsing', () => {
  it('parses zip / wend / patches practice seeds', () => {
    expect(parseCuratedCatalogueSeed('zip:practice:zip-cat-v2-easy-0000')).toEqual({
      catalogVersion: 'zip-v2',
      token: 'zip-cat-v2-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('wend:practice:wend-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'wend-v1',
      token: 'wend-cat-v1-easy-0000',
    });
    expect(parseCuratedCatalogueSeed('patches:practice:patches-cat-v1-easy-0000')).toEqual({
      catalogVersion: 'patches-v1',
      token: 'patches-cat-v1-easy-0000',
    });
  });

  it('rejects non-curated practice tokens', () => {
    expect(parseCuratedCatalogueSeed('patches:practice:random-uuid')).toBeNull();
    expect(parseCuratedCatalogueSeed('zip:daily:2026-07-24:easy')).toBeNull();
  });

  it('maps token prefixes to catalogue versions', () => {
    expect(catalogVersionForToken('patches-cat-v1-medium-0003')).toBe('patches-v1');
    expect(catalogVersionForToken('nope')).toBeNull();
  });
});
