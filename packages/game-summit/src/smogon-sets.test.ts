import { describe, expect, it } from 'vitest';
import {
  isSmogonFormat,
  smogonFormatGeneration,
  smogonFormats,
  smogonSetsForSpecies,
} from './smogon-sets.js';

const dump = {
  Pikachu: {
    'Light Ball': {
      level: 100,
      ability: 'Static',
      item: 'Light Ball',
      nature: 'Timid',
      teraType: 'Electric',
      evs: { hp: 0, atk: 0, def: 0, spa: 252, spd: 4, spe: 252 },
      moves: ['Thunderbolt', 'Grass Knot', 'Volt Switch', 'Hidden Power Ice'],
    },
    Empty: { moves: [] },
    Sweeper: {
      ability: ['Chlorophyll', 'Overgrow'],
      item: 'Life Orb',
      nature: ['Timid', 'Naive'],
      teratypes: ['Fire', 'Ground'],
      evs: { def: 4, spa: 252, spe: 252 },
      moves: ['Growth', 'Giga Drain', 'Weather Ball', ['Sludge Bomb', 'Earth Power']],
    },
  },
};

describe('smogon sets', () => {
  it('lists formats for a ruleset and rejects unknown ones', () => {
    expect(smogonFormats('gen9').map((format) => format.id)).toContain('gen9doublesou');
    expect(smogonFormats('gen1').map((format) => format.id)).not.toContain('gen1doublesou');
    expect(isSmogonFormat('gen9ou')).toBe(true);
    expect(isSmogonFormat('gen9custom')).toBe(false);
    expect(smogonFormatGeneration('gen3ou')).toBe(3);
    expect(smogonFormatGeneration('https://example.test')).toBeNull();
  });

  it('maps one species dump to Showdown text', () => {
    const sets = smogonSetsForSpecies(dump, 'pikachu', 9);
    expect(sets.map((set) => set.name)).toEqual(['Light Ball', 'Sweeper']);
    expect(sets[0]!.showdown).toBe(
      [
        'Pikachu @ Light Ball',
        'Ability: Static',
        'Tera Type: Electric',
        'EVs: 252 SpA / 4 SpD / 252 Spe',
        'Timid Nature',
        '- Thunderbolt',
        '- Grass Knot',
        '- Volt Switch',
        '- Hidden Power Ice',
      ].join('\n'),
    );
    expect(sets[1]!.showdown).toContain('Ability: Chlorophyll');
    expect(sets[1]!.showdown).toContain('Timid Nature');
    expect(sets[1]!.showdown).toContain('Tera Type: Fire');
    expect(sets[1]!.showdown).toContain('- Sludge Bomb');
    expect(sets[1]!.showdown).not.toContain('Earth Power');
    expect(smogonSetsForSpecies(dump, 'pikachu', 3)[0]!.showdown).not.toContain('Tera Type');
    expect(smogonSetsForSpecies(dump, 'Pikachu', 1)[0]!.showdown).not.toContain('Ability:');
    expect(smogonSetsForSpecies(dump, 'missingno', 9)).toEqual([]);
    expect(() => smogonSetsForSpecies(null, 'pikachu', 9)).toThrow(/not an object/);
  });
});
