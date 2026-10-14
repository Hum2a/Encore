import { describe, expect, it } from 'vitest';
import { makeRng } from '@encore/engine-core';
import { showdownSeedFrom, aiSeedFrom, battleSeeds } from './seed.js';
import { buildFormat, runtimeOptions } from './format.js';
import { logHash } from './hash.js';
import { parseProtocol, protocolLines } from './protocol.js';
import type { Modifier, RulesetId } from './types.js';
describe('seeds/formats/protocol', () => {
  it('pins isolated seeded streams and four bounded engine words', () => {
    expect(battleSeeds('a')).toEqual(battleSeeds('a'));
    expect(battleSeeds('a')).not.toEqual(battleSeeds('b'));
    const rng = makeRng('bounded');
    for (let i = 0; i < 100; i++)
      for (const n of showdownSeedFrom(rng)) {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(65535);
      }
    expect(aiSeedFrom(makeRng('a'))).toBe(aiSeedFrom(makeRng('a')));
  });
  it('maps every supported generation and modifier; rejects unknown input', () => {
    for (let gen = 1; gen <= 9; gen++)
      expect(buildFormat(`gen${gen}` as RulesetId)).toBe(`gen${gen}customgame`);
    expect(
      buildFormat('gen3', [
        { kind: 'levelOverride', level: 50 },
        { kind: 'itemClause' },
        { kind: 'sleepClause' },
        { kind: 'speciesClause' },
        { kind: 'inverse' },
      ]),
    ).toBe(
      'gen3customgame@@@Adjust Level = 50,Item Clause = 1,Sleep Clause Mod,Species Clause,Inverse Mod',
    );
    expect(runtimeOptions([{ kind: 'startingWeather', weather: 'raindance' }])).toEqual({
      startingWeather: 'raindance',
    });
    expect(() => buildFormat('gen0' as RulesetId)).toThrow();
    expect(() => buildFormat('gen3', [{ kind: 'wat' } as unknown as Modifier])).toThrow(
      'Unknown modifier',
    );
    expect(() => buildFormat('gen3', [{ kind: 'levelOverride', level: 101 }])).toThrow();
    expect(() => buildFormat('gen3', [{ kind: 'itemClause' }, { kind: 'itemClause' }])).toThrow(
      'Duplicate',
    );
  });
  it('selects split channels, strips timestamps and parses typed events', () => {
    const lines = [
      '|t:|123',
      '|split|p1',
      '|-damage|p1a: A|42/100',
      '|-damage|p1a: A|42/100 public',
      '|split|p2',
      '|switch|p2a: B|B|150/200',
      '|switch|p2a: B|B|75/100',
      '|turn|2',
    ];
    expect(protocolLines(lines, 'p1')).toEqual([
      '|-damage|p1a: A|42/100',
      '|switch|p2a: B|B|75/100',
      '|turn|2',
    ]);
    expect(protocolLines(lines, 'public')).not.toContain('|switch|p2a: B|B|150/200');
    expect(logHash(lines)).toBe(logHash(['|t:|999', ...lines.slice(1)]));
    expect(parseProtocol(lines)[0]).toMatchObject({
      kind: '-damage',
      actor: 'p1a: A',
      condition: '42/100',
    });
    expect(
      parseProtocol([
        '|move|p1a: A|Surf|p2a: B',
        '|faint|p2a: B',
        '|win|Player',
        '|tie',
        '|-status|p1a: A|brn',
      ]),
    ).toMatchObject([
      { kind: 'move' },
      { kind: 'faint' },
      { kind: 'win' },
      { kind: 'tie' },
      { kind: 'other', command: '-status' },
    ]);
    expect(() => protocolLines(['|split|p1', 'one'])).toThrow('Incomplete');
  });
});
