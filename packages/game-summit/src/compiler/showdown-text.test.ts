import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  exportShowdownText,
  headerObject,
  parseShowdownText,
  ShowdownParseError,
} from './showdown-text.js';

const pkg = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, pkg), 'utf8').replace(/\r\n/g, '\n');

/** The fenced block under an Appendix A heading in the build plan. */
function appendixBlock(heading: string): string {
  const plan = read('../../docs/summit-build-plan.md');
  const start = plan.indexOf(heading);
  expect(start).toBeGreaterThan(-1);
  const open = plan.indexOf('```\n', start) + 4;
  return plan.slice(open, plan.indexOf('```', open));
}

describe('Showdown export parser', () => {
  it.each([
    ['A.1 Red', '### A.1'],
    ['A.2 gen3-classic', '### A.2'],
  ])('round-trips Appendix %s from the build plan', (_label, heading) => {
    const text = appendixBlock(heading);
    expect(exportShowdownText(parseShowdownText(text))).toBe(text);
  });

  it.each(['content/pools/gen3-classic.txt', 'content/trainers/red.txt'])(
    'round-trips %s',
    (file) => {
      const text = read(file);
      expect(exportShowdownText(parseShowdownText(text, file))).toBe(text);
    },
  );

  it('reads the pool header and every set', () => {
    const parsed = parseShowdownText(read('content/pools/gen3-classic.txt'));
    expect(headerObject(parsed)).toEqual({ id: 'gen3-classic', ruleset: 'gen3', version: '1' });
    expect(parsed.sets).toHaveLength(36);
    expect(parsed.sets[0]).toMatchObject({
      line: 3,
      species: 'Gyarados',
      item: 'Leftovers',
      ability: 'Intimidate',
      nature: 'Adamant',
      evs: { hp: 4, atk: 252, spe: 252 },
      moves: ['Dragon Dance', 'Earthquake', 'Double-Edge', 'Hydro Pump'],
      tags: [],
      weight: 1,
    });
  });

  it('parses set metadata comments, nicknames, gender and optional lines', () => {
    const text = [
      '# id: test-pool | ruleset: gen3 | version: 2',
      '## a free-form note that is ignored',
      '',
      '# id: sparky | tags: physical, pivot | weight: 2.5',
      'Sparky (Pikachu) (F) @ Light Ball',
      'Ability: Static',
      'Level: 50',
      'Shiny: Yes',
      'EVs: 252 SpA / 252 Spe',
      'Timid Nature',
      'IVs: 0 Atk',
      '- Thunderbolt',
      '',
    ].join('\n');
    const parsed = parseShowdownText(text);
    expect(headerObject(parsed)).toMatchObject({ id: 'test-pool', version: '2' });
    expect(parsed.sets[0]).toMatchObject({
      id: 'sparky',
      tags: ['physical', 'pivot'],
      weight: 2.5,
      name: 'Sparky',
      species: 'Pikachu',
      gender: 'F',
      level: 50,
      shiny: true,
      ivs: { atk: 0 },
    });
    const withoutLines = (sets: typeof parsed.sets) => sets.map((set) => ({ ...set, line: 0 }));
    expect(withoutLines(parseShowdownText(exportShowdownText(parsed)).sets)).toEqual(
      withoutLines(parsed.sets),
    );
  });

  it.each([
    ['Pikachu\nWings: Yes\n- Thunderbolt', 2, 'Unsupported line "Wings: Yes"'],
    ['Pikachu\nEVs: 300 SpA\n- Thunderbolt', 2, 'SpA 300 > 255'],
    ['Pikachu\nEVs: 4 Luck\n- Thunderbolt', 2, 'Bad stat entry "4 Luck"'],
    ['# colour: yellow\nPikachu\n- Thunderbolt', 1, 'Unknown set metadata "colour"'],
    ['# weight: -1\nPikachu\n- Thunderbolt', 1, 'Weight must be a positive number'],
    ['Pikachu\n- Thunderbolt\n# tags: late', 3, 'Comments must come before the set'],
    ['Pikachu\n- Thunderbolt\n\n# tags: orphan', 4, 'Comment block is not attached to a set'],
  ])('reports a readable error with the line number (%#)', (text, line, reason) => {
    let error: unknown;
    try {
      parseShowdownText(text, 'content/pools/test.txt');
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(ShowdownParseError);
    expect((error as ShowdownParseError).message).toBe(`content/pools/test.txt:${line}: ${reason}`);
  });
});
