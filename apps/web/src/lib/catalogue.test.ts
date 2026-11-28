import { describe, expect, it } from 'vitest';
import {
  curatedCataloguePuzzleId,
  hasGameCatalogue,
  isCuratedCatalogueToken,
} from './catalogue.js';
import { KINSHIP_BAND_COUNTS } from '@encore/game-kinship';

it('integrates the Kinship catalogue with bounded sequential ids', () => {
  expect(hasGameCatalogue('kinship')).toBe(true);
  expect(hasGameCatalogue('grove')).toBe(true);
  expect(isCuratedCatalogueToken('kinship-cat-v1-easy-0000')).toBe(true);
  expect(curatedCataloguePuzzleId('kinship-cat-v1-easy-0000')).toBe(1);
  expect(curatedCataloguePuzzleId('kinship-cat-v1-medium-0000')).toBe(KINSHIP_BAND_COUNTS.easy + 1);
  expect(curatedCataloguePuzzleId('kinship-cat-v1-hard-0000')).toBe(
    KINSHIP_BAND_COUNTS.easy + KINSHIP_BAND_COUNTS.medium + 1,
  );
  expect(curatedCataloguePuzzleId('kinship-cat-v1-hard-9999')).toBeNull();
});

describe('catalogue helpers', () => {
  it('detects curated tokens', () => {
    expect(isCuratedCatalogueToken('stitch-cat-v2-easy-0001')).toBe(true);
    expect(isCuratedCatalogueToken('weave-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('quilt-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('lattice-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('polar-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('crest-cat-v1-medium-0001')).toBe(true);
    expect(isCuratedCatalogueToken('rung-cat-v1-hard-0000')).toBe(true);
    expect(isCuratedCatalogueToken('needle-cat-v1-easy-0003')).toBe(true);
    expect(isCuratedCatalogueToken('glyph-cat-v1-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('glyph-duo-cat-v1-medium-0001')).toBe(true);
    expect(isCuratedCatalogueToken('glyph-octo-cat-v2-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken('glyph-octo-cat-v3-easy-0000')).toBe(true);
    expect(isCuratedCatalogueToken(crypto.randomUUID())).toBe(false);
  });

  it('knows which games have a catalogue asset', () => {
    expect(hasGameCatalogue('stitch')).toBe(true);
    expect(hasGameCatalogue('weave')).toBe(true);
    expect(hasGameCatalogue('quilt')).toBe(true);
    expect(hasGameCatalogue('lattice')).toBe(true);
    expect(hasGameCatalogue('polar')).toBe(true);
    expect(hasGameCatalogue('crest')).toBe(true);
    expect(hasGameCatalogue('rung')).toBe(true);
    expect(hasGameCatalogue('needle')).toBe(true);
    expect(hasGameCatalogue('meld')).toBe(true);
    expect(hasGameCatalogue('glyph')).toBe(true);
    expect(hasGameCatalogue('glyph-duo')).toBe(true);
    expect(hasGameCatalogue('glyph-trio')).toBe(true);
    expect(hasGameCatalogue('glyph-octo')).toBe(true);
    expect(hasGameCatalogue('stub')).toBe(false);
  });

  it('maps curated tokens to catalogue display ids', () => {
    expect(curatedCataloguePuzzleId('quilt-cat-v1-easy-0000')).toBe(1);
    expect(curatedCataloguePuzzleId('quilt-cat-v1-easy-0023')).toBe(24);
    expect(curatedCataloguePuzzleId('quilt-cat-v1-medium-0000')).toBe(401);
    expect(curatedCataloguePuzzleId('weave-cat-v1-medium-0000')).toBe(41);
    expect(curatedCataloguePuzzleId('lattice-cat-v1-hard-0000')).toBe(801);
    expect(curatedCataloguePuzzleId('polar-cat-v1-medium-0000')).toBe(41);
    expect(curatedCataloguePuzzleId('needle-cat-v1-hard-0000')).toBe(81);
    expect(curatedCataloguePuzzleId('glyph-cat-v1-easy-0000')).toBe(1);
    expect(curatedCataloguePuzzleId('glyph-cat-v1-medium-0000')).toBe(81);
    expect(curatedCataloguePuzzleId('glyph-duo-cat-v1-hard-0000')).toBe(161);
    expect(curatedCataloguePuzzleId(crypto.randomUUID())).toBeNull();
  });
});
