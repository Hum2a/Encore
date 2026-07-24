import { describe, expect, it } from 'vitest';
import {
  isCatalogEntryUnlocked,
  listPlayerGames,
  type PlayerCatalogEntry,
} from './registry.js';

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

const COMING_SOON_IDS = ['polar', 'crest', 'rung', 'needle'] as const;

describe('PLAYER_CATALOG coming soon scaffolding', () => {
  it('includes the coming-soon games', () => {
    const byId = new Map(listPlayerGames().map((g) => [g.id, g]));
    for (const id of COMING_SOON_IDS) {
      const entry = byId.get(id);
      expect(entry, id).toBeDefined();
      expect(entry!.status).toBe('coming_soon');
      expect(isCatalogEntryUnlocked(entry!, true)).toBe(false);
    }
  });

  it('exposes Lattice as beta with catalog.lattice', () => {
    const lattice = listPlayerGames().find((g) => g.id === 'lattice');
    expect(lattice).toBeDefined();
    expect(lattice!.status).toBe('beta');
    expect(lattice!.betaFlag).toBe('catalog.lattice');
    expect(isCatalogEntryUnlocked(lattice!, false)).toBe(false);
  });
});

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
