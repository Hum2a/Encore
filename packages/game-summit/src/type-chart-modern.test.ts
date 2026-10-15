import { Dex } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { attackingTypes, typeEffectiveness } from './type-chart.js';

describe('modern static type charts', () => {
  for (const generation of [6, 7, 8, 9]) {
    it(`matches every simulator matchup in Gen ${generation}`, () => {
      const dex = Dex.forGen(generation);
      const types = attackingTypes(generation);
      expect(types).toHaveLength(18);
      for (const attack of types)
        for (const defender of types) {
          const expected = dex.getImmunity(attack, defender)
            ? 2 ** dex.getEffectiveness(attack, defender)
            : 0;
          expect(
            typeEffectiveness(generation, attack, [defender]),
            `${attack} against ${defender}`,
          ).toBe(expected);
        }
    });
  }
});
