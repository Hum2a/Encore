import { describe, expect, it } from 'vitest';
import { isCuratedCatalogueToken } from './catalogue.js';

describe('catalogue helpers', () => {
  it('detects curated tokens', () => {
    expect(isCuratedCatalogueToken('zip-cat-v2-easy-0001')).toBe(true);
    expect(isCuratedCatalogueToken('wend-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('patches-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken(crypto.randomUUID())).toBe(false);
  });
});
