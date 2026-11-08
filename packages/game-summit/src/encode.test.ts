import { describe, expect, it } from 'vitest';
import { decodeSummit, encodeSummit, puzzleProblem } from './encode.js';
import { generateSummit } from './generate.js';
import { summitContent } from './registry/content.js';

const puzzle = generateSummit(summitContent, 'summit', 'encode-test').puzzle;
const encoded = encodeSummit(puzzle);
const parts = encoded.split('|');
const withPart = (index: number, value: string) =>
  parts.map((part, i) => (i === index ? value : part)).join('|');

describe('encode/decode', () => {
  it('round-trips and uses the documented layout', () => {
    expect(encoded).toMatch(
      /^S1\|summit\|[1-9]\d{0,5}\|[a-z-]+(,[a-z-]+){5}\|0\|\d+,\d+,\d+,\d+\|\d+:\d+:\d+:\d+$/,
    );
    expect(decodeSummit(summitContent, encoded)).toEqual(puzzle);
    const v1 =
      'S1|summit|1|gengar,umbreon,blaziken,arcanine,machamp,kingdra|0|41315,4264,10294,51860|668:46737:32636:23535';
    expect(encodeSummit(decodeSummit(summitContent, v1))).toBe(v1);
    expect(encodeSummit(decodeSummit(summitContent, encoded))).toBe(encoded);
  });

  it('accepts any valid lead', () => {
    expect(decodeSummit(summitContent, withPart(4, '5')).defaultLead).toBe(5);
  });

  it.each([
    ['an unknown puzzle version', withPart(0, 'S2'), 'Unsupported Summit puzzle version S2'],
    ['an unknown content version', withPart(2, '9'), 'Unknown Summit content version summit@9'],
    ['an unknown challenge', withPart(1, 'summit-nobody'), 'Unknown Summit content version'],
    ['a set outside the pool', withPart(3, parts[3]!.replace(/^[a-z-]+/, 'mewtwo')), 'not in pool'],
    [
      'a duplicate set',
      withPart(3, `${parts[3]!.split(',')[1]},${parts[3]!.split(',').slice(1).join(',')}`),
      'duplicate set ids',
    ],
    [
      'five sets',
      withPart(3, parts[3]!.split(',').slice(1).join(',')),
      'team has 5 sets, expected 6',
    ],
    ['a lead of 6', withPart(4, '6'), 'Invalid Summit puzzle encoding'],
    ['a seed above 65535', withPart(5, '70000,1,2,3'), 'bad battle seed'],
    ['an AI seed above 65535', withPart(6, '1:2:3:99999'), 'bad AI seed'],
    ['three seed parts', withPart(5, '1,2,3'), 'Invalid Summit puzzle encoding'],
    ['trailing junk', `${encoded}|x`, 'Invalid Summit puzzle encoding'],
    ['upper-case ids', encoded.toUpperCase(), 'Invalid Summit puzzle encoding'],
    ['an empty string', '', 'Invalid Summit puzzle encoding'],
  ])('rejects %s', (_label, input, message) => {
    expect(() => decodeSummit(summitContent, input)).toThrow(message);
  });

  it('rejects a puzzle for another challenge when one is expected', () => {
    expect(() => decodeSummit(summitContent, encoded, 'summit-lance')).toThrow(
      'Puzzle is for summit, not summit-lance',
    );
  });

  it('flags puzzles this build cannot play', () => {
    expect(puzzleProblem(summitContent, puzzle)).toBeNull();
    expect(puzzleProblem(summitContent, { ...puzzle, engineVersion: '@pkmn/sim@0.9.0' })).toMatch(
      /engine/,
    );
    expect(puzzleProblem(summitContent, { ...puzzle, rulesetId: 'gen4' })).toMatch(/ruleset/);
    expect(
      puzzleProblem(summitContent, { ...puzzle, modifiers: [{ kind: 'sleepClause' }] }),
    ).toMatch(/modifiers/);
  });
});
