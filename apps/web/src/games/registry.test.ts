import { describe, expect, it } from 'vitest';
import { isCatalogEntryUnlocked, type PlayerCatalogEntry } from './registry.js';

const live: PlayerCatalogEntry = {
  id: 'stitch',
  displayName: 'Stitch',
  genre: 'Path fill',
  blurb: 'x',
  status: 'live',
};

const soon: PlayerCatalogEntry = {
  id: 'soon',
  displayName: 'Soon',
  genre: 'x',
  blurb: 'x',
  status: 'coming_soon',
};

const beta: PlayerCatalogEntry = {
  id: 'beta-game',
  displayName: 'Beta',
  genre: 'x',
  blurb: 'x',
  status: 'beta',
  betaFlag: 'catalog.example',
};

describe('isCatalogEntryUnlocked', () => {
  it('unlocks live for everyone', () => {
    expect(isCatalogEntryUnlocked(live, false)).toBe(true);
    expect(isCatalogEntryUnlocked(live, true)).toBe(true);
  });

  it('keeps coming_soon locked', () => {
    expect(isCatalogEntryUnlocked(soon, true)).toBe(false);
  });

  it('unlocks beta only for testers with an active flag', () => {
    const flags = [
      { id: 'catalog.example', description: 'Example', status: 'beta' as const },
    ];
    expect(isCatalogEntryUnlocked(beta, false, flags)).toBe(false);
    expect(isCatalogEntryUnlocked(beta, true, flags)).toBe(true);
    expect(isCatalogEntryUnlocked(beta, true, [])).toBe(false);
  });
});
