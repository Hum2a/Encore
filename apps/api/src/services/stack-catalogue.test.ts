import { expect, it } from 'vitest';
import { catalogVersionForToken, parseCuratedCatalogueSeed } from './leaderboard.js';

it('keeps Stack catalogue results separate from random practice and other editions', () => {
  expect(parseCuratedCatalogueSeed('stack:practice:stack-cat-v1-easy-0000')).toEqual({
    catalogVersion: 'stack-v1',
    token: 'stack-cat-v1-easy-0000',
  });
  expect(parseCuratedCatalogueSeed('stack:practice:random')).toBeNull();
  expect(parseCuratedCatalogueSeed('stack:practice:stack-cat-v2-easy-0000')).toBeNull();
  expect(parseCuratedCatalogueSeed('kinship:practice:stack-cat-v1-easy-0000')).toBeNull();
  expect(catalogVersionForToken('stack-cat-v1-hard-0000')).toBe('stack-v1');
});
