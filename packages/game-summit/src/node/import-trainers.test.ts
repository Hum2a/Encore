import { describe, expect, it } from 'vitest';
import { headerObject, parseShowdownText } from '../compiler/showdown-text.js';
import { buildTrainerDrafts, extractSetText } from './import-trainers.js';

// Same shape as the trainer simulator's GymLeaderPokemon.txt: sets separated
// by lines starting with "|"; team entries point at a line inside the set.
const POKEMON = [
  'Onix @ Eviolite',
  'Level: 50',
  'Hardy Nature',
  'Ability: Sturdy',
  '- Stone Edge',
  '- Rock Slide',
  '- Sandstorm',
  '- Iron Head',
  '|Golem @ Leftovers',
  'Level: 50',
  'Hardy Nature',
  'Ability: Sturdy',
  '- Earthquake',
  '- Rock Slide',
  '- Explosion',
  '- Double-Edge',
  '|Alakazam @ Twisted Spoon',
  'Level: 50',
  'Hardy Nature',
  'Ability: Magic Guard',
  '- Psychic',
  '- Calm Mind',
  '- Recover',
  '- Focus Blast',
].join('\n');

const TEAMS = JSON.stringify({
  Brock: [
    ['Onix', 1],
    ['Golem', 9],
  ],
  Sabrina: [['Alakzam', 17]],
});

describe('summit:import', () => {
  it('finds sets the same way as the trainer simulator', () => {
    const lines = POKEMON.split('\n');
    expect(extractSetText(lines, 1)?.split('\n')[0]).toBe('Onix @ Eviolite');
    expect(extractSetText(lines, 9)?.split('\n')[0]).toBe('Golem @ Leftovers');
    expect(extractSetText(lines, 12)?.split('\n')).toHaveLength(8);
    expect(extractSetText(lines, 99)).toBeNull();
  });

  it('writes drafts with every illegal item, move and ability flagged', () => {
    const drafts = buildTrainerDrafts({ teamsJson: TEAMS, pokemonText: POKEMON, ruleset: 'gen3' });
    expect(drafts.map((d) => d.file)).toEqual(['brock.txt', 'sabrina.txt']);
    const [brock, sabrina] = drafts;
    expect(brock!.issues).toEqual(
      expect.arrayContaining([
        'item: Eviolite (Onix)',
        'move: Stone Edge (Onix)',
        'move: Iron Head (Onix)',
      ]),
    );
    expect(brock!.issues.some((i) => i.includes('Golem'))).toBe(false);
    expect(sabrina!.issues).toEqual(
      expect.arrayContaining([
        'note: team lists "Alakzam" but the set is Alakazam',
        'ability: Magic Guard (Alakazam)',
        'move: Focus Blast (Alakazam)',
      ]),
    );

    expect(brock!.body).toMatch(
      /^## DRAFT trainer from summit:import\. Never published automatically\./,
    );
    expect(brock!.body).toContain('##   item: Eviolite (Onix)');
    const parsed = parseShowdownText(brock!.body);
    expect(headerObject(parsed)).toEqual({ draft: 'true', trainer: 'Brock', ruleset: 'gen3' });
    expect(parsed.sets.map((s) => s.species)).toEqual(['Onix', 'Golem']);
  });

  it('rejects malformed team files', () => {
    expect(() =>
      buildTrainerDrafts({
        teamsJson: '{"Brock": [["Onix"]]}',
        pokemonText: POKEMON,
        ruleset: 'gen3',
      }),
    ).toThrow();
  });
});
