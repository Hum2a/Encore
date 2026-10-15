import { practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { generateSummit } from './generate.js';
import { summitContent } from './registry/content.js';

describe('expanded battle rotation', () => {
  it('adds species in a separate pool and retains every original set', () => {
    const original = summitContent.get('pool', 'gen3-classic@1');
    const expandedV1 = summitContent.get('pool', 'gen3-expanded@1');
    const expandedV2 = summitContent.get('pool', 'gen3-expanded@2');
    expect(original.sets).toHaveLength(36);
    expect(expandedV1.sets).toHaveLength(49);
    expect(expandedV2.sets.length).toBeGreaterThan(expandedV1.sets.length);
    expect(expandedV1.sets.slice(0, original.sets.length)).toEqual(original.sets);
    expect(expandedV2.sets.slice(0, expandedV1.sets.length)).toEqual(expandedV1.sets);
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
    });
  }
  it('represents every introduced generation in the modern rotation', async () => {
    const { Dex } = await import('@pkmn/sim');
    const pool = summitContent.get('pool', 'gen9-world-tour@1');
    expect(pool.sets).toHaveLength(33);
    expect([...new Set(pool.sets.map((set) => Dex.species.get(set.species).gen))].sort()).toEqual([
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
      expect(summitContent.challengeOn(id, '2026-11-16')).not.toBeNull();
    });
  }
});
