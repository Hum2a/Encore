import { makeRng } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { estimateMatchup, heuristicAi, shouldSwitchOut } from './heuristic.js';
import type { AiContext, AiMon, AiMoveInfo, AiView, ScoredMove } from './registry.js';

/** A tiny Gen 3 type chart for crafted states. */
const CHART: Record<string, Record<string, number>> = {
  Fire: { Grass: 2, Water: 0.5, Fire: 0.5 },
  Water: { Fire: 2, Grass: 0.5, Water: 0.5 },
  Grass: { Water: 2, Fire: 0.5, Grass: 0.5 },
  Normal: { Ghost: 0 },
  Electric: { Water: 2, Ground: 0 },
  Ground: { Electric: 2 },
};
const effectiveness = (type: string, defender: readonly string[]) =>
  defender.reduce((m, d) => m * (CHART[type]?.[d] ?? 1), 1);

function mon(overrides: Partial<AiMon> = {}): AiMon {
  return {
    slot: 0,
    species: 'Mon',
    types: ['Normal'],
    baseStats: { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 },
    hp: 100,
    maxhp: 100,
    status: '',
    boosts: {},
    volatiles: [],
    ability: '',
    firstTurn: false,
    lastMove: '',
    ...overrides,
  };
}

function info(idx: number, overrides: Partial<AiMoveInfo> = {}): AiMoveInfo {
  return {
    idx,
    id: `move${idx}`,
    type: 'Normal',
    category: 'Physical',
    basePower: 80,
    disabled: false,
    status: '',
    volatileStatus: '',
    selfBoosts: {},
    sideCondition: '',
    weather: '',
    heals: false,
    selfDestructs: false,
    priority: 0,
    ...overrides,
  };
}

function scored(idx: number, damage: number, status = false): ScoredMove {
  return { idx, min: damage, max: damage, accuracy: 100, targetHp: 100, status, effectiveness: 1 };
}

function context(opts: {
  self?: Partial<AiMon>;
  foe?: Partial<AiMon>;
  bench?: AiMon[];
  moves: Array<[Partial<AiMoveInfo>, number]>;
  needSwitch?: boolean;
  view?: Partial<AiView>;
}): AiContext {
  const moveInfo = opts.moves.map(([m], idx) => info(idx, m));
  const view: AiView = {
    generation: 3,
    weather: '',
    self: mon(opts.self),
    foe: mon({ slot: 0, ...opts.foe }),
    bench: opts.bench ?? [],
    selfRemaining: 1 + (opts.bench?.length ?? 0),
    foeRemaining: 6,
    moveInfo,
    selfSide: [],
    foeSide: [],
    effectiveness,
    ...opts.view,
  };
  return {
    needSwitch: opts.needSwitch ?? false,
    moves: opts.moves.map(([m, damage], idx) => scored(idx, damage, m.category === 'Status')),
    switches: (opts.bench ?? []).map((b) => ({ idx: b.slot, moves: [] })),
    rng: makeRng('heuristic-test'),
    params: {},
    view,
  };
}

describe('heuristic AI', () => {
  it('picks the strongest forecast hit by default', () => {
    expect(
      heuristicAi(
        context({
          moves: [
            [{}, 20],
            [{}, 45],
            [{ category: 'Status' }, 0],
          ],
        }),
      ),
    ).toEqual({ type: 'move', idx: 1 });
  });

  it('uses Fake Out only on the first turn out', () => {
    const moves: Array<[Partial<AiMoveInfo>, number]> = [
      [{ id: 'fakeout' }, 10],
      [{}, 30],
    ];
    expect(heuristicAi(context({ self: { firstTurn: true }, moves }))).toEqual({
      type: 'move',
      idx: 0,
    });
    expect(heuristicAi(context({ moves }))).toEqual({ type: 'move', idx: 1 });
  });

  it('explodes when low against a healthy foe', () => {
    const moves: Array<[Partial<AiMoveInfo>, number]> = [
      [{}, 30],
      [{ id: 'explosion', selfDestructs: true }, 90],
    ];
    expect(heuristicAi(context({ self: { hp: 20 }, moves }))).toEqual({ type: 'move', idx: 1 });
    // Healthy: Explosion is never the plain damage pick.
    expect(heuristicAi(context({ moves }))).toEqual({ type: 'move', idx: 0 });
  });

  it('sets up at full HP in a good matchup, and recovers when low', () => {
    const setup: Array<[Partial<AiMoveInfo>, number]> = [
      [{}, 30],
      [{ id: 'swordsdance', category: 'Status', selfBoosts: { atk: 2 } }, 0],
    ];
    const good = { self: { types: ['Water'] }, foe: { types: ['Fire'] } };
    expect(heuristicAi(context({ ...good, moves: setup }))).toEqual({ type: 'move', idx: 1 });
    expect(
      heuristicAi(context({ ...good, self: { ...good.self, boosts: { atk: 6 } }, moves: setup })),
    ).toEqual({ type: 'move', idx: 0 });
    const recover: Array<[Partial<AiMoveInfo>, number]> = [
      [{}, 30],
      [{ id: 'recover', category: 'Status', heals: true }, 0],
    ];
    expect(heuristicAi(context({ self: { hp: 30 }, moves: recover }))).toEqual({
      type: 'move',
      idx: 1,
    });
  });

  it('sharp (hard tier): a sure KO beats setup, preferring accuracy then priority', () => {
    const good = { self: { types: ['Water'] }, foe: { types: ['Fire'] } };
    const moves: Array<[Partial<AiMoveInfo>, number]> = [
      [{ id: 'swordsdance', category: 'Status', selfBoosts: { atk: 2 } }, 0],
      [{}, 120],
      [{ id: 'quickattack', priority: 1 }, 100],
    ];
    expect(heuristicAi(context({ ...good, moves }))).toEqual({ type: 'move', idx: 0 });
    const sharp = { ...context({ ...good, moves }), params: { sharp: 1 } };
    expect(heuristicAi(sharp)).toEqual({ type: 'move', idx: 2 });
    // Not a sure KO (the low roll falls short): the usual rules apply.
    const short = { ...context({ ...good, moves: [moves[0]!, [{}, 90]] }), params: { sharp: 1 } };
    expect(heuristicAi(short)).toEqual({ type: 'move', idx: 0 });
  });

  it('paralyses a faster healthy foe but not an Electric or Ground one', () => {
    const moves: Array<[Partial<AiMoveInfo>, number]> = [
      [{}, 30],
      [{ id: 'thunderwave', type: 'Electric', category: 'Status', status: 'par' }, 0],
    ];
    const faster = { baseStats: { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 120 } };
    expect(heuristicAi(context({ foe: faster, moves }))).toEqual({ type: 'move', idx: 1 });
    expect(heuristicAi(context({ foe: { ...faster, types: ['Ground'] }, moves }))).toEqual({
      type: 'move',
      idx: 0,
    });
    expect(heuristicAi(context({ foe: { ...faster, status: 'brn' }, moves }))).toEqual({
      type: 'move',
      idx: 0,
    });
  });

  it('switches out of a losing matchup to the best answer, and picks well when forced', () => {
    const answer = mon({ slot: 3, types: ['Water'] });
    const weak = mon({ slot: 2, types: ['Grass'] });
    const ctx = context({
      self: { types: ['Grass'] },
      foe: { types: ['Fire'] },
      bench: [weak, answer],
      moves: [[{}, 30]],
      view: { effectiveness },
    });
    // Grass into Fire is -1.5 before HP; drop Attack to force the threshold.
    ctx.view!.self.boosts = { def: -3 };
    expect(shouldSwitchOut(ctx.view!, [2, 3])).toBe(true);
    expect(heuristicAi(ctx)).toEqual({ type: 'switch', idx: 3 });
    expect(heuristicAi({ ...ctx, needSwitch: true, moves: [] })).toEqual({
      type: 'switch',
      idx: 3,
    });
  });

  it('takes trainer params: a switch threshold and a mistake rate', () => {
    const answer = mon({ slot: 3, types: ['Water'] });
    const ctx = context({
      self: { types: ['Grass'] },
      foe: { types: ['Fire'] },
      bench: [answer],
      moves: [
        [{}, 30],
        [{}, 10],
      ],
      view: { effectiveness },
    });
    // A stubborn trainer stays in a bad matchup.
    expect(shouldSwitchOut(ctx.view!, [3], -10)).toBe(false);
    expect(heuristicAi({ ...ctx, params: { switchThreshold: -10 } })).toEqual({
      type: 'move',
      idx: 0,
    });
    // mistake 1 always picks a random legal move; mistake 0 never draws from the RNG.
    const picks = new Set(
      Array.from({ length: 20 }, (_, i) =>
        JSON.stringify(
          heuristicAi({
            ...ctx,
            rng: makeRng(`m${i}`),
            params: { mistake: 1, switchThreshold: -10 },
          }),
        ),
      ),
    );
    expect(picks.size).toBe(2);
    const rng = makeRng('quiet');
    const before = makeRng('quiet').next();
    heuristicAi({ ...ctx, rng, params: { switchThreshold: -10 } });
    expect(rng.next()).toBe(before);
  });

  it('scores matchups by type, speed and HP fraction', () => {
    const water = mon({ types: ['Water'] });
    const fire = mon({ types: ['Fire'] });
    const view = context({ moves: [[{}, 1]] }).view!;
    expect(estimateMatchup(view, water, fire)).toBeGreaterThan(0);
    expect(estimateMatchup(view, fire, water)).toBeLessThan(0);
  });

  it('only draws randomness when nothing useful is left', () => {
    const ctx = context({
      moves: [
        [{ category: 'Status', id: 'splash' }, 0],
        [{ category: 'Status', id: 'growl' }, 0],
      ],
    });
    const before = makeRng('heuristic-test').next();
    heuristicAi(ctx);
    expect(ctx.rng.next()).not.toBe(before);
    const damage = context({ moves: [[{}, 10]] });
    heuristicAi(damage);
    expect(damage.rng.next()).toBe(before);
  });
});
