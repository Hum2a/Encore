import { describe, expect, it } from 'vitest';
import {
  curatedCataloguePuzzleId,
  hasGameCatalogue,
  isCuratedCatalogueToken,
} from './catalogue.js';

describe('catalogue helpers', () => {
  it('detects curated tokens', () => {
    expect(isCuratedCatalogueToken('zip-cat-v2-easy-0001')).toBe(true);
    expect(isCuratedCatalogueToken('wend-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('patches-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken(crypto.randomUUID())).toBe(false);
  });

  it('knows which games have a catalogue asset', () => {
    expect(hasGameCatalogue('zip')).toBe(true);
    expect(hasGameCatalogue('wend')).toBe(true);
    expect(hasGameCatalogue('patches')).toBe(true);
    expect(hasGameCatalogue('stub')).toBe(false);
  });

  it('maps curated tokens to catalogue display ids', () => {
    expect(curatedCataloguePuzzleId('patches-cat-v1-easy-0000')).toBe(1);
    expect(curatedCataloguePuzzleId('patches-cat-v1-easy-0023')).toBe(24);
    expect(curatedCataloguePuzzleId('patches-cat-v1-medium-0000')).toBe(401);
    expect(curatedCataloguePuzzleId('wend-cat-v1-medium-0000')).toBe(41);
    expect(curatedCataloguePuzzleId(crypto.randomUUID())).toBeNull();
  });
});
