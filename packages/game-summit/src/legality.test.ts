import { describe, expect, it } from 'vitest';
import {
  buildCustomSet,
  customSetProblems,
  customSetShowdown,
  legalItems,
  legalSpecies,
  reviewImportedSets,
  type CustomSetInput,
} from './legality.js';
import { summitContent } from './registry/content.js';

const full = (n: number) => ({ hp: n, atk: n, def: n, spa: n, spd: n, spe: n });

describe('custom set legality (Gen 3)', () => {
  it('offers the mirrored species with their Gen 3 abilities and learnable moves', () => {
    const species = legalSpecies();
    const tyranitar = species.find((s) => s.id === 'tyranitar')!;
    expect(tyranitar.abilities.map((a) => a.id)).toEqual(['sandstream']);
    expect(tyranitar.moves.map((m) => m.id)).toEqual(
      expect.arrayContaining(['dragondance', 'earthquake']),
    );
    // Pre-evolution moves count (Larvitar's egg moves).
    expect(tyranitar.moves.map((m) => m.id)).toContain('outrage');
    expect(legalItems().map((i) => i.id)).toEqual(
      expect.arrayContaining(['leftovers', 'choiceband']),
    );
  });

  it('compiles a hand-built copy of a pool set exactly as the content compiler did', () => {
    const pool = summitContent.get('pool', 'gen3-classic@1');
    for (const set of pool.sets.slice(0, 12)) {
      const input: CustomSetInput = {
        species: set.speciesId,
        ability: set.ability.id,
        item: set.item?.id ?? null,
        nature: set.nature,
        evs: { ...set.evs },
        ivs: { ...set.ivs },
        moves: set.moves.map((m) => m.id),
      };
      expect(customSetProblems(input), set.id).toEqual([]);
      const built = buildCustomSet(input, `custom-${set.id}`);
      expect({ ...built, id: set.id, tags: set.tags, weight: set.weight, name: set.name }).toEqual({
        ...set,
        name: set.name,
      });
    }
  });

  it('explains what makes a set illegal', () => {
    const base: CustomSetInput = {
      species: 'gyarados',
      ability: 'intimidate',
      item: 'leftovers',
      nature: 'adamant',
      evs: { ...full(0), atk: 252, spe: 252, hp: 4 },
      ivs: full(31),
      moves: ['dragondance', 'earthquake'],
    };
    expect(customSetProblems(base)).toEqual([]);
    expect(customSetProblems({ ...base, ability: 'levitate' })).toEqual([
      'Gyarados cannot have that ability.',
    ]);
    expect(customSetProblems({ ...base, moves: ['dragondance', 'spore'] })).toEqual([
      'Gyarados cannot learn Spore in Gen 3.',
    ]);
    expect(customSetProblems({ ...base, evs: full(100) })).toEqual([
      'EVs add up to 600; the most is 510.',
    ]);
    expect(customSetProblems({ ...base, moves: [] })).toEqual(['Pick 1 to 4 moves.']);
    expect(customSetProblems({ ...base, species: 'arceus' })).toEqual(['Pick a Pokémon.']);
    expect(() => buildCustomSet({ ...base, nature: 'grumpy' }, 'custom-x')).toThrow(/nature/);
  });

  it('exports a hand-built set as Showdown text', () => {
    const base: CustomSetInput = {
      species: 'gyarados',
      ability: 'intimidate',
      item: 'leftovers',
      nature: 'adamant',
      evs: { ...full(0), atk: 252, spe: 252, hp: 4 },
      ivs: full(31),
      moves: ['dragondance', 'earthquake'],
    };
    expect(customSetShowdown(base)).toBe(
      [
        'Gyarados @ Leftovers',
        'Ability: Intimidate',
        'EVs: 4 HP / 252 Atk / 252 Spe',
        'Adamant Nature',
        '- Dragon Dance',
        '- Earthquake',
      ].join('\n'),
    );
    const imported = reviewImportedSets(customSetShowdown(base));
    expect(imported).toEqual([
      { species: 'Gyarados', showdown: customSetShowdown(base), problems: [] },
    ]);
    expect(reviewImportedSets('Pikachu\nEVs: 4 Luck\n- Tackle')[0]!.problems[0]).toMatch(
      /import\.txt/,
    );
    expect(customSetShowdown({ ...base, ivs: { ...base.ivs, atk: 0, spe: 0 } })).toContain(
      'IVs: 0 Atk / 0 Spe',
    );
  });
});
