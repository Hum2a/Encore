import { Battle, Teams } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { levelUp } from './generate.js';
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

  it('uses DVs and stat experience with no nature in Gen 1-2 (simulator parity)', () => {
    // Tauros at level 100 with max DVs (IV 30) and stat experience (EV 252): the
    // simulator stores 353 HP / 298 Atk / 288 Def / 238 Special / 318 Spe.
    const fill = (n: number) => ({ hp: n, atk: n, def: n, spa: n, spd: n, spe: n });
    const stats = calcStats(1, {
      base: { hp: 75, atk: 100, def: 95, spa: 70, spd: 70, spe: 110 },
      ivs: fill(30),
      evs: fill(252),
      level: 100,
      nature: 'Adamant',
    });
    expect(stats).toEqual({ hp: 353, atk: 298, def: 288, spa: 238, spd: 238, spe: 318 });
  });

  it("equals the simulator's stored stats for every frozen set, in its ruleset", () => {
    const groups = [
      ...summitContent.list('pool').map((p) => ({ ruleset: p.ruleset, sets: p.sets })),
      ...summitContent.list('trainer').map((t) => ({ ruleset: t.ruleset, sets: t.team })),
    ];
    for (const { ruleset, sets: all } of groups) {
      const generation = Number(ruleset.slice(3));
      // The hard tier's trainer is 5 levels up (levelUp); check that path too.
      const sets = [...all, ...all.slice(0, 2).map((set) => levelUp(set, 5, generation))];
      for (let i = 0; i < sets.length; i += 6) {
        const chunk = sets.slice(i, i + 6);
        const battle = new Battle({
          formatid: `${ruleset}customgame` as never,
          seed: [1, 2, 3, 4],
        });
        battle.setPlayer('p1', { name: 'a', team: Teams.pack(chunk.map(toBattleSet) as never) });
        battle.setPlayer('p2', { name: 'b', team: Teams.pack(chunk.map(toBattleSet) as never) });
        chunk.forEach((set, slot) => {
          const mon = battle.sides[0]!.pokemon[slot]!;
          expect({ ...mon.storedStats, hp: mon.maxhp }, `${ruleset} ${set.id}`).toEqual(set.stats);
        });
      }
    }
  });
});
