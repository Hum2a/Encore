import { practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { generateSummit } from './generate.js';
import { summitContent } from './registry/content.js';

describe('expanded battle rotation', () => {
  it('adds species in a separate pool and retains every original set', () => {
    const original = summitContent.get('pool', 'gen3-classic@1');
    const expandedV1 = summitContent.get('pool', 'gen3-expanded@1');
    const expandedV2 = summitContent.get('pool', 'gen3-expanded@2');
    const expandedV3 = summitContent.get('pool', 'gen3-expanded@3');
    expect(original.sets).toHaveLength(36);
    expect(expandedV1.sets).toHaveLength(49);
    expect(expandedV2.sets.length).toBeGreaterThan(expandedV1.sets.length);
    expect(expandedV3.sets.length).toBeGreaterThan(expandedV2.sets.length);
    expect(expandedV1.sets.slice(0, original.sets.length)).toEqual(original.sets);
    expect(expandedV2.sets.slice(0, expandedV1.sets.length)).toEqual(expandedV1.sets);
    expect(expandedV3.sets.slice(0, expandedV2.sets.length)).toEqual(expandedV2.sets);
    expect(summitContent.get('challenge', 'summit@1').pool).toEqual({
      id: 'gen3-classic',
      version: 1,
    });
  });
  for (const id of ['summit-karen', 'summit-wallace-rain', 'summit-steven-draft']) {
    it(`${id} generates deterministic teams that pass static fairness checks`, () => {
      for (let i = 0; i < 10; i++) {
        const seed = practiceSeed(id, `expansion-${i}`);
        const result = generateSummit(summitContent, id, seed);
        expect(result.balance.passed).toBe(true);
        expect(generateSummit(summitContent, id, seed).puzzle).toEqual(result.puzzle);
      }
      expect(summitContent.challengeOn(id, '2026-11-15')).toBeNull();
      expect(summitContent.challengeOn(id, '2026-11-16')?.version).toBe(1);
      expect(summitContent.challengeOn(id, '2026-11-16')?.pool).toEqual({
        id: 'gen3-expanded',
        version: 1,
      });
      expect(summitContent.challengeOn(id, '2026-12-01')?.version).toBe(2);
      expect(summitContent.challengeOn(id, '2026-12-01')?.pool).toEqual({
        id: 'gen3-expanded',
        version: 2,
      });
      expect(summitContent.challengeOn(id, '2026-12-15')?.version).toBe(3);
      expect(summitContent.challengeOn(id, '2026-12-15')?.pool).toEqual({
        id: 'gen3-expanded',
        version: 3,
      });
    });
  }
  it('grows throwback pools while retaining prior sets', () => {
    const kantoV1 = summitContent.get('pool', 'gen1-kanto@1');
    const kantoV2 = summitContent.get('pool', 'gen1-kanto@2');
    const sinnohV1 = summitContent.get('pool', 'gen4-sinnoh@1');
    const sinnohV2 = summitContent.get('pool', 'gen4-sinnoh@2');
    expect(kantoV2.sets.length).toBeGreaterThan(kantoV1.sets.length);
    expect(sinnohV2.sets.length).toBeGreaterThan(sinnohV1.sets.length);
    expect(kantoV2.sets.slice(0, kantoV1.sets.length)).toEqual(kantoV1.sets);
    expect(sinnohV2.sets.slice(0, sinnohV1.sets.length)).toEqual(sinnohV1.sets);
    // Kanto is weekly Thursday; Sinnoh is weekly Tuesday.
    expect(summitContent.challengeOn('summit-kanto', '2026-12-10')?.version).toBe(1);
    expect(summitContent.challengeOn('summit-kanto', '2026-12-17')?.version).toBe(2);
    expect(summitContent.challengeOn('summit-kanto', '2026-12-17')?.pool).toEqual({
      id: 'gen1-kanto',
      version: 2,
    });
    expect(summitContent.challengeOn('summit-sinnoh', '2026-12-08')?.version).toBe(1);
    expect(summitContent.challengeOn('summit-sinnoh', '2026-12-15')?.version).toBe(2);
    expect(summitContent.challengeOn('summit-sinnoh', '2026-12-15')?.pool).toEqual({
      id: 'gen4-sinnoh',
      version: 2,
    });
  });
  it('represents every introduced generation in the modern rotation', async () => {
    const { Dex } = await import('@pkmn/sim');
    const poolV1 = summitContent.get('pool', 'gen9-world-tour@1');
    const poolV2 = summitContent.get('pool', 'gen9-world-tour@2');
    expect(poolV1.sets).toHaveLength(33);
    expect(poolV2.sets.length).toBeGreaterThan(poolV1.sets.length);
    expect(poolV2.sets.slice(0, poolV1.sets.length)).toEqual(poolV1.sets);
    expect([...new Set(poolV2.sets.map((set) => Dex.species.get(set.species).gen))].sort()).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });
  for (const trainer of ['iris', 'diantha', 'kukui', 'leon', 'nemona']) {
    it(`generates deterministic, statically fair world-tour teams against ${trainer}`, () => {
      const id = `summit-${trainer}`;
      for (let i = 0; i < 12; i++) {
        const seed = practiceSeed(id, `world-tour-${i}`);
        const result = generateSummit(summitContent, id, seed);
        expect(result.balance.passed).toBe(true);
        expect(result.puzzle.rulesetId).toBe('gen9');
        expect(generateSummit(summitContent, id, seed).puzzle).toEqual(result.puzzle);
      }
      expect(summitContent.challengeOn(id, '2026-11-15')).toBeNull();
      expect(summitContent.challengeOn(id, '2026-11-16')?.version).toBe(1);
      expect(summitContent.challengeOn(id, '2026-12-15')?.version).toBe(2);
      expect(summitContent.challengeOn(id, '2026-12-15')?.pool).toEqual({
        id: 'gen9-world-tour',
        version: 2,
      });
      expect(summitContent.challengeOn(id, '2027-01-01')?.version).toBe(3);
      expect(summitContent.challengeOn(id, '2027-01-01')?.pool).toEqual({
        id: 'gen9-world-tour',
        version: 3,
      });
    });
  }
});

/** Final starter of each generation, in generation order. */
const STARTER_LINES = [
  ['venusaur', 'charizard', 'blastoise'],
  ['meganium', 'typhlosion', 'feraligatr'],
  ['sceptile', 'blaziken', 'swampert'],
  ['torterra', 'infernape', 'empoleon'],
  ['serperior', 'emboar', 'samurott'],
  ['chesnaught', 'delphox', 'greninja'],
  ['decidueye', 'incineroar', 'primarina'],
  ['rillaboom', 'cinderace', 'inteleon'],
  ['meowscarada', 'skeledirge', 'quaquaval'],
] as const;

const LITTLE_CUP_LINES = [
  ['bulbasaur', 'charmander', 'squirtle'],
  ['chikorita', 'cyndaquil', 'totodile'],
  ['treecko', 'torchic', 'mudkip'],
] as const;

describe('starter lines by generation', () => {
  function speciesIds(poolId: string): Set<string> {
    return new Set(summitContent.get('pool', poolId).sets.map((set) => set.speciesId));
  }

  it('keeps only the starter lines that exist in that generation', () => {
    const cases = [
      ['gen1-kanto@2', 1],
      ['gen3-classic@2', 3],
      ['gen3-expanded@3', 3],
      ['gen4-sinnoh@3', 4],
      ['gen9-world-tour@3', 9],
    ] as const;
    for (const [poolId, generations] of cases) {
      const ids = speciesIds(poolId);
      for (let gen = 0; gen < STARTER_LINES.length; gen++) {
        for (const speciesId of STARTER_LINES[gen]!) {
          expect(ids.has(speciesId), `${poolId} ${speciesId}`).toBe(gen < generations);
        }
      }
    }
    const littleCup = speciesIds('gen3-little-cup@2');
    for (const line of LITTLE_CUP_LINES) {
      for (const speciesId of line) expect(littleCup.has(speciesId), speciesId).toBe(true);
    }
  });

  it('cuts starter pools over without moving earlier dates', () => {
    expect(summitContent.challengeOn('summit-sinnoh', '2026-12-15')?.pool.version).toBe(2);
    expect(summitContent.challengeOn('summit-sinnoh', '2027-01-05')?.pool).toEqual({
      id: 'gen4-sinnoh',
      version: 3,
    });
    expect(summitContent.challengeOn('summit', '2026-12-31')?.pool.version).toBe(1);
    expect(summitContent.challengeOn('summit', '2027-01-01')?.pool).toEqual({
      id: 'gen3-classic',
      version: 2,
    });
    expect(summitContent.challengeOn('summit-lance', '2026-11-30')?.version).toBe(1);
    expect(summitContent.challengeOn('summit-lance', '2026-12-28')?.pool).toEqual({
      id: 'gen3-classic',
      version: 2,
    });
    expect(summitContent.challengeOn('summit-little-cup', '2026-12-14')?.version).toBe(1);
    expect(summitContent.challengeOn('summit-little-cup', '2027-01-18')?.pool).toEqual({
      id: 'gen3-little-cup',
      version: 2,
    });
  });
});
