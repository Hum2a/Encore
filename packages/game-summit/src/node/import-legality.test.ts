import { describe, expect, it } from 'vitest';
import { Dex, TeamValidator } from '@pkmn/sim';
import data from '../generated/admin-legality-gen3.json' with { type: 'json' };
import { reviewImportedSets, type LegalityData } from '../legality-check.js';
import { parseShowdownText } from '../compiler/showdown-text.js';
import { toPokemonSet } from './sim-dex.js';

const snapshot = data as LegalityData;
const glalie = `Glalie @ Leftovers
EVs: 252 HP / 4 Atk / 252 Spe
Jolly Nature
- Spikes
- Explosion
- Earthquake
- Hidden Power Grass`;
const review = (text: string) => reviewImportedSets(text, snapshot)[0]!;

describe('Gen 3 analysis set imports', () => {
  it('accepts Glalie, fills its only ability and exports the typed move and IVs', () => {
    const result = review(glalie);
    expect(result.problems).toEqual([]);
    expect(result.showdown).toContain('Ability: Inner Focus');
    expect(result.showdown).toContain('- Hidden Power Grass');
    expect(result.showdown).toContain('IVs:');
    expect(review(result.showdown)).toEqual(result);
    const parsed = parseShowdownText(result.showdown, 'import.txt').sets[0]!;
    expect(TeamValidator.get('gen3ou').validateTeam([toPokemonSet(parsed, 3)])).toBeNull();
  });
  it('checks every Hidden Power type against the full Gen 3 validator', () => {
    for (const type of [
      'Fighting',
      'Flying',
      'Poison',
      'Ground',
      'Rock',
      'Bug',
      'Ghost',
      'Steel',
      'Fire',
      'Water',
      'Grass',
      'Electric',
      'Psychic',
      'Ice',
      'Dragon',
      'Dark',
    ]) {
      const result = review(glalie.replace('Hidden Power Grass', `Hidden Power ${type}`));
      expect(result.problems, type).toEqual([]);
      const parsed = parseShowdownText(result.showdown, 'import.txt').sets[0]!;
      expect(Dex.forGen(3).getHiddenPower(toPokemonSet(parsed, 3).ivs)).toEqual({
        type,
        power: 70,
      });
      expect(TeamValidator.get('gen3ou').validateTeam([toPokemonSet(parsed, 3)]), type).toBeNull();
    }
  });
  it('preserves explicit IVs and rejects a spread that contradicts the typed move', () => {
    const result = review(glalie.replace('Jolly Nature', 'Jolly Nature\nIVs: 0 Atk'));
    expect(result.problems).toEqual([]);
    expect(result.showdown).toContain('0 Atk');
    expect(
      review(
        glalie.replace(
          'Jolly Nature',
          'Jolly Nature\nIVs: 31 HP / 31 Atk / 31 Def / 31 SpA / 31 SpD / 31 Spe',
        ),
      ).problems,
    ).toContain('The IV spread does not match the Hidden Power type.');
  });
  it('still rejects illegal abilities, moves and ambiguous omitted abilities', () => {
    expect(review(glalie.replace('EVs:', 'Ability: Levitate\nEVs:')).problems).toContain(
      'Glalie cannot have that ability.',
    );
    expect(review(glalie.replace('- Spikes', '- Spore')).problems).toContain(
      'Glalie cannot learn Spore in Gen 3.',
    );
    expect(review('Ralts\nTimid Nature\n- Confusion').problems).toContain(
      'Choose an ability for Ralts.',
    );
  });
});
