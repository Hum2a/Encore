import { Battle, Teams } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { summitContent, toBattleSet } from './registry/content.js';
import { calcStats, NATURES } from './stat-calc.js';

describe('calcStats', () => {
  it('knows all 25 natures', () => {
    expect(Object.keys(NATURES)).toHaveLength(25);
  });

  it('matches a hand-worked Gen 3 example (Timid Pikachu)', () => {
    expect(
      calcStats(3, {
        base: { hp: 35, atk: 55, def: 30, spa: 50, spd: 40, spe: 90 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        evs: { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 },
        level: 100,
        nature: 'Timid',
      }),
    ).toEqual({ hp: 212, atk: 131, def: 96, spa: 199, spd: 116, spe: 306 });
  });

  it('rejects generations without natures', () => {
    expect(() =>
      calcStats(2, {
        base: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        level: 100,
        nature: 'Hardy',
      }),
    ).toThrow(/gen2/);
  });

  it("equals the simulator's stored stats for every frozen v1 set", () => {
    const sets = [
      ...summitContent.get('pool', 'gen3-classic@1').sets,
      ...summitContent.get('trainer', 'red@1').team,
    ];
    for (let i = 0; i < sets.length; i += 6) {
      const chunk = sets.slice(i, i + 6);
      const battle = new Battle({ formatid: 'gen3customgame' as never, seed: [1, 2, 3, 4] });
      battle.setPlayer('p1', { name: 'a', team: Teams.pack(chunk.map(toBattleSet) as never) });
      battle.setPlayer('p2', { name: 'b', team: Teams.pack(chunk.map(toBattleSet) as never) });
      chunk.forEach((set, slot) => {
        const mon = battle.sides[0]!.pokemon[slot]!;
        expect({ ...mon.storedStats, hp: mon.maxhp }, set.id).toEqual(set.stats);
      });
    }
  });
});
