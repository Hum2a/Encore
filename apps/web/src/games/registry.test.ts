import { describe, expect, it } from 'vitest';
import {
  CATALOG_FAMILIES,
  isCatalogEntryUnlocked,
  listPlayerGames,
  listPlayerGamesByFamily,
  type PlayerCatalogEntry,
} from './registry.js';

const live: PlayerCatalogEntry = {
  id: 'stitch',
  displayName: 'Stitch',
  family: 'grid-logic',
  genre: 'Path fill',
  blurb: 'x',
  status: 'live',
};

const soon: PlayerCatalogEntry = {
  id: 'soon',
  displayName: 'Soon',
  family: 'grid-logic',
  genre: 'x',
  blurb: 'x',
  status: 'coming_soon',
};

const beta: PlayerCatalogEntry = {
  id: 'beta-game',
  displayName: 'Beta',
  family: 'grid-logic',
  genre: 'x',
  blurb: 'x',
  status: 'beta',
  betaFlag: 'catalog.example',
};

const BETA_GRID_IDS = ['polar', 'crest', 'rung', 'needle'] as const;

describe('PLAYER_CATALOG coming soon scaffolding', () => {
  it('exposes Polar, Crest, Rung, and Needle as closed betas', () => {
    const byId = new Map(listPlayerGames().map((g) => [g.id, g]));
    for (const id of BETA_GRID_IDS) {
      const entry = byId.get(id);
      expect(entry, id).toBeDefined();
      expect(entry!.status).toBe('beta');
      expect(entry!.betaFlag).toBe(`catalog.${id}`);
      expect(isCatalogEntryUnlocked(entry!, false)).toBe(false);
      expect(isCatalogEntryUnlocked(entry!, true)).toBe(true);
    }
  });

  it('exposes Meld as a live game for everyone', () => {
    const meld = listPlayerGames().find((g) => g.id === 'meld');
    expect(meld).toBeDefined();
    expect(meld!.status).toBe('live');
    expect(meld!.betaFlag).toBeUndefined();
    expect(isCatalogEntryUnlocked(meld!, false)).toBe(true);
  });

  it('exposes Lattice as beta with catalog.lattice', () => {
    const lattice = listPlayerGames().find((g) => g.id === 'lattice');
    expect(lattice).toBeDefined();
    expect(lattice!.status).toBe('beta');
    expect(lattice!.betaFlag).toBe('catalog.lattice');
    expect(isCatalogEntryUnlocked(lattice!, false)).toBe(false);
  });

  it('lists the home categories in tab order with their labels', () => {
    expect(CATALOG_FAMILIES.map((f) => [f.id, f.tab])).toEqual([
      ['grid-logic', 'LinkedIn'],
      ['letter-guess', 'Wordle'],
      ['trees', 'Trees'],
      ['geography', 'Geography'],
      ['pokemon-battle', 'Pokémon'],
    ]);
    expect(CATALOG_FAMILIES[0]?.analog).toBe('Like LinkedIn puzzles');
    expect(CATALOG_FAMILIES[1]?.analog).toBe('Like Wordle');
    expect(listPlayerGamesByFamily('trees').map((game) => game.id)).toEqual(
      expect.arrayContaining(['kinship', 'grove', 'stack', 'parlance']),
    );
    expect(
      listPlayerGamesByFamily('trees').every((game) =>
        ['animal-guess', 'plant-guess', 'technology-guess', 'language-guess'].includes(game.family),
      ),
    ).toBe(true);
    expect(CATALOG_FAMILIES[3]?.analog).toBe('Like geography globes');
    expect(CATALOG_FAMILIES[4]?.analog).toBe('Daily battles and guesses');
  });

  it('lists Atlas under geography', () => {
    const geo = listPlayerGamesByFamily('geography');
    expect(geo.map((g) => g.id)).toEqual([
      'atlas',
      'atlas-europe',
      'atlas-africa',
      'atlas-asia',
      'atlas-north-america',
      'atlas-south-america',
      'atlas-oceania',
    ]);
    expect(isCatalogEntryUnlocked(geo[0]!, false)).toBe(true);
  });

  it('groups Glyph variants under letter-guess', () => {
    const letters = listPlayerGamesByFamily('letter-guess').map((g) => g.id);
    expect(letters).toEqual([
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
      'glyph-scaffold',
      'glyph-constraint',
    ]);
    for (const id of letters) {
      const entry = listPlayerGames().find((g) => g.id === id);
      if (id === 'glyph-scaffold' || id === 'glyph-constraint') {
        expect(entry?.status).toBe('beta');
        expect(entry?.betaFlag).toBe('catalog.glyph');
        // catalog.glyph is public - siblings are open with a beta badge.
        expect(isCatalogEntryUnlocked(entry!, false)).toBe(true);
        continue;
      }
      expect(entry?.status).toBe('live');
      expect(entry?.betaFlag).toBeUndefined();
      expect(isCatalogEntryUnlocked(entry!, false)).toBe(true);
    }
    expect(listPlayerGamesByFamily('grid-logic').some((g) => g.id === 'stitch')).toBe(true);
  });
});

describe('isCatalogEntryUnlocked', () => {
  it('makes Grove publicly accessible in the plant-guess family', () => {
    const grove = listPlayerGamesByFamily('plant-guess')[0]!;
    expect(grove.id).toBe('grove');
    expect(isCatalogEntryUnlocked(grove, false)).toBe(true);
  });

  it('makes Kinship publicly accessible in the animal-guess family', () => {
    const kinship = listPlayerGamesByFamily('animal-guess')[0]!;
    expect(kinship.id).toBe('kinship');
    expect(isCatalogEntryUnlocked(kinship, false)).toBe(true);
  });

  it('makes every Summit challenge publicly accessible', () => {
    const battles = listPlayerGamesByFamily('pokemon-battle');
    expect(battles.length).toBeGreaterThan(0);
    expect(battles.some((entry) => entry.id === 'pokeguess')).toBe(true);
    for (const entry of battles) {
      expect(entry.status).toBe('live');
      expect(entry.betaFlag).toBeUndefined();
      expect(isCatalogEntryUnlocked(entry, false)).toBe(true);
    }
  });
  it('unlocks live for everyone', () => {
    expect(isCatalogEntryUnlocked(live, false)).toBe(true);
    expect(isCatalogEntryUnlocked(live, true)).toBe(true);
  });

  it('keeps coming_soon locked', () => {
    expect(isCatalogEntryUnlocked(soon, true)).toBe(false);
  });

  it('unlocks beta only for testers with an active flag', () => {
    const flags = [{ id: 'catalog.example', description: 'Example', status: 'beta' as const }];
    expect(isCatalogEntryUnlocked(beta, false, flags)).toBe(false);
    expect(isCatalogEntryUnlocked(beta, true, flags)).toBe(true);
    expect(isCatalogEntryUnlocked(beta, true, [])).toBe(false);
  });
});
