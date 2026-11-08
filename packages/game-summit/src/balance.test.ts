import { Dex } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { checkBalance, defensiveMultiplier, type BalanceCheckId } from './balance.js';
import { summitContent } from './registry/content.js';
import type { CompiledSet } from './registry/schemas.js';
import { attackingTypes, typeEffectiveness } from './type-chart.js';

const pool = summitContent.get('pool', 'gen3-classic@1');
const red = summitContent.get('trainer', 'red@1');
const sets = (...ids: string[]): CompiledSet[] =>
  ids.map((id) => {
    const set = pool.sets.find((s) => s.id === id);
    if (!set) throw new Error(id);
    return set;
  });
const check = (team: CompiledSet[], id: BalanceCheckId) =>
  checkBalance(team, red, 3).checks.find((c) => c.id === id)!;

describe('type charts', () => {
  it.each([
    [1, 15],
    [3, 17],
    [4, 17],
  ])('gen%i matches the simulator for every attacking and defending type', (gen, count) => {
    const dex = Dex.forGen(gen);
    const types = attackingTypes(gen);
    expect(types).toHaveLength(count);
    for (const attack of [...types, ...(gen === 1 ? [] : ['???'])]) {
      for (const defend of types) {
        const expected = !dex.getImmunity(attack, defend)
          ? 0
          : 2 ** dex.getEffectiveness(attack, defend);
        expect(typeEffectiveness(gen, attack, [defend]), `${attack} -> ${defend}`).toBe(expected);
      }
    }
  });

  it('multiplies dual types and applies ability immunities', () => {
    expect(typeEffectiveness(3, 'Grass', ['Ground', 'Rock'])).toBe(4);
    expect(typeEffectiveness(3, 'Electric', ['Water', 'Flying'])).toBe(4);
    const [flygon, jolteon, lapras, houndoom] = sets('flygon', 'jolteon', 'lapras', 'houndoom');
    expect(defensiveMultiplier(3, flygon!, 'Ground')).toBe(0);
    expect(defensiveMultiplier(3, jolteon!, 'Electric')).toBe(0);
    expect(defensiveMultiplier(3, lapras!, 'Water')).toBe(0);
    expect(defensiveMultiplier(3, houndoom!, 'Fire')).toBe(0);
    expect(typeEffectiveness(6, 'Fairy', ['Dragon'])).toBe(2);
    expect(() => typeEffectiveness(10, 'Fairy', ['Dragon'])).toThrow(/gen10/);
  });
});

describe('fair-day checks', () => {
  it('passes a well-rounded team with the maximum score', () => {
    const report = checkBalance(
      sets('swampert', 'metagross', 'machamp', 'starmie', 'salamence', 'umbreon'),
      red,
      3,
    );
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    expect(report).toMatchObject({ passed: true, score: 100 });
  });

  it('needs an answer to the lead', () => {
    const lead = check(
      sets('kingdra', 'alakazam', 'gengar', 'umbreon', 'blissey', 'ludicolo'),
      'lead-answer',
    );
    expect(lead).toMatchObject({ passed: false, weight: 30, detail: 'Nothing answers pikachu.' });
    // A Ground type is immune to Electric and hits back super effectively.
    expect(
      check(sets('kingdra', 'alakazam', 'gengar', 'umbreon', 'blissey', 'donphan'), 'lead-answer')
        .passed,
    ).toBe(true);
  });

  it('rejects a shared 4x weakness to a trainer STAB', () => {
    const shared = check(
      sets('rhydon', 'swampert', 'metagross', 'machamp', 'starmie', 'salamence'),
      'no-shared-4x',
    );
    expect(shared.passed).toBe(false);
    expect(shared.detail).toBe('Shared 4x weakness to Grass (rhydon, swampert).');
  });

  it('needs two physical options into each special wall', () => {
    const walls = check(
      sets('alakazam', 'starmie', 'jolteon', 'gengar', 'lapras', 'kingdra'),
      'special-wall-physical',
    );
    expect(walls.passed).toBe(false);
    expect(walls.detail).toMatch(/snorlax \(0\)/);
  });

  it('needs super-effective coverage on four of six', () => {
    const blissey = sets('blissey')[0]!;
    const coverage = check(Array(6).fill(blissey), 'coverage');
    expect(coverage).toMatchObject({
      passed: false,
      detail: 'Super-effective coverage on 1 of 6.',
    });
  });

  it('rejects four or more members weak to one type', () => {
    const stacked = check(
      sets('gyarados', 'skarmory', 'starmie', 'lapras', 'machamp', 'swampert'),
      'no-stacked-weakness',
    );
    expect(stacked.passed).toBe(false);
    expect(stacked.detail).toMatch(/Electric/);
  });

  it('scores as the sum of passed weights', () => {
    const report = checkBalance(
      sets('kingdra', 'alakazam', 'gengar', 'umbreon', 'blissey', 'ludicolo'),
      red,
      3,
    );
    const expected = report.checks.reduce((sum, c) => sum + (c.passed ? c.weight : 0), 0);
    expect(report.score).toBe(expected);
    expect(report.score).toBeLessThan(100);
  });
});
