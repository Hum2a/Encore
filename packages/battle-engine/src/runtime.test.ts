import { describe, expect, it } from 'vitest';
import { Battle, Dex, type PokemonSet } from '@pkmn/sim';
import { BattleRuntime } from './runtime.js';
import { BattleError } from './errors.js';
import { simDamage } from './ai/damage.js';
import { calcDamage } from '../build/calc-damage.js';
import { fixtureSetup, scriptedAction } from './__fixtures__/setups.js';
import type { Action, BattleSetup } from './types.js';
import { ENGINE_VERSION } from './version.js';
import { buildFormat } from './format.js';

function small(p1Moves = ['Tackle'], p2Moves = ['Tackle'], species = 'Snorlax'): BattleSetup {
  return {
    format: 'gen3customgame',
    seed: [1, 2, 3, 4],
    p1: { name: 'Player', lead: 0, team: [{ species, moves: p1Moves }] },
    p2: {
      name: 'Opponent',
      team: [{ species, moves: p2Moves }],
      ai: { profile: 'greedy', seed: 'ai' },
    },
  };
}
function run(setup: BattleSetup) {
  const runtime = new BattleRuntime(setup);
  const actions: Action[] = [];
  const hashes: number[] = [];
  try {
    let state = runtime.state();
    for (let i = 0; state.outcome === 'playing' && i < 1000; i++) {
      const action = scriptedAction(state, i);
      const result = runtime.choose(action);
      actions.push(action);
      hashes.push(result.record!.logHash);
      state = result.state;
    }
    expect(state.outcome).not.toBe('playing');
    return { actions, hashes, state };
  } finally {
    runtime.destroy();
  }
}

describe('runtime determinism and journals', () => {
  it('same setup/actions give identical logs and different seeds change them', () => {
    const setup = fixtureSetup(0);
    expect(run(setup)).toEqual(run(setup));
    expect(run({ ...setup, seed: [5, 6, 7, 8] }).hashes).not.toEqual(run(setup).hashes);
  });
  it('replay equals live for twenty complete scripted battles', () => {
    for (let i = 0; i < 20; i++) {
      const setup = fixtureSetup(i);
      const live = run(setup);
      const replay = new BattleRuntime(setup);
      try {
        expect(replay.replay(live.actions, live.hashes).state).toEqual(live.state);
      } finally {
        replay.destroy();
      }
    }
  });
  it('rejects invalid choice indexes/phase without altering state or future outcomes', () => {
    const runtime = new BattleRuntime(small());
    const control = new BattleRuntime(small());
    try {
      const before = runtime.initial();
      for (const action of [
        { type: 'move', idx: 9 },
        { type: 'move', idx: -1 },
        { type: 'switch', idx: 0 },
        { type: 'move', idx: 0.5 },
      ] as Action[])
        expect(() => runtime.choose(action)).toThrow(BattleError);
      expect(runtime.initial()).toEqual(before);
      expect(runtime.choose({ type: 'move', idx: 0 })).toEqual(
        control.choose({ type: 'move', idx: 0 }),
      );
    } finally {
      runtime.destroy();
      control.destroy();
    }
  });
  it('rejects mismatches and malformed journals transactionally', () => {
    const setup = small();
    const runtime = new BattleRuntime(setup);
    try {
      runtime.choose({ type: 'move', idx: 0 });
      const before = runtime.initial();
      expect(() => runtime.replay([{ type: 'move', idx: 0 }], [0])).toThrow(/mismatch/);
      expect(runtime.initial()).toEqual(before);
      expect(() => runtime.replay([{ type: 'move', idx: 99 }])).toThrow(BattleError);
      expect(() => runtime.replay([], [1])).toThrow(BattleError);
      expect(() => runtime.replay(Array(10001).fill({ type: 'move', idx: 0 }))).toThrow(
        BattleError,
      );
      expect(runtime.initial()).toEqual(before);
    } finally {
      runtime.destroy();
    }
    expect(() => new BattleRuntime({ ...setup, engineVersion: 'wrong' })).toThrow('Pinned engine');
    expect(ENGINE_VERSION).toBe('@pkmn/sim@0.10.11');
  });
  it('enforces the cap at the completed turn and locks a terminal battle', () => {
    const runtime = new BattleRuntime({ ...small(['Splash'], ['Splash']), turnCap: 2 });
    try {
      runtime.choose({ type: 'move', idx: 0 });
      const result = runtime.choose({ type: 'move', idx: 0 });
      expect(result.state).toMatchObject({ turn: 2, outcome: 'tie', moves: [], switches: [] });
      expect(result.protocol).toContain('|tie');
      expect(result.protocol).not.toContain('|turn|3');
      expect(() => runtime.choose({ type: 'move', idx: 0 })).toThrow();
    } finally {
      runtime.destroy();
    }
  });
  it('handles forced opponent and player switches with stable original slots', () => {
    const setup = small(['Explosion'], ['Splash']);
    setup.p1.team.push({ species: 'Starmie', moves: ['Surf'] });
    setup.p2.team.push({ species: 'Magikarp', moves: ['Splash'] });
    const runtime = new BattleRuntime(setup);
    try {
      let result = runtime.choose({ type: 'move', idx: 0 });
      expect(result.state.needSwitch).toBe(true);
      expect(() => runtime.choose({ type: 'move', idx: 0 })).toThrow();
      expect(() => runtime.choose({ type: 'forfeit' })).toThrow();
      result = runtime.choose({ type: 'switch', idx: 1 });
      expect(result.state.pa).toBe(1);
      expect(result.state.needSwitch).toBe(false);
      expect(result.state.p[0]!.fainted).toBe(true);
      expect(result.state.moves[0]!.name).toBe('Surf');
    } finally {
      runtime.destroy();
    }
  });
  it('handles a mutual last faint as tie', () => {
    const runtime = new BattleRuntime(small(['Explosion'], ['Splash'], 'Snorlax'));
    try {
      expect(runtime.choose({ type: 'move', idx: 0 }).state.outcome).toBe('tie');
    } finally {
      runtime.destroy();
    }
  });
  it('identifies the winning side even when both display names are the same', () => {
    const setup = small();
    setup.p2.name = setup.p1.name;
    const runtime = new BattleRuntime(setup);
    try {
      const result = runtime.choose({ type: 'forfeit' });
      expect(result.state.outcome).toBe('lost');
      expect(runtime.replay([{ type: 'forfeit' }], [result.record!.logHash]).state.outcome).toBe(
        'lost',
      );
    } finally {
      runtime.destroy();
    }
  });
  it('supports generation-specific categories and all nine singles presets', () => {
    for (let gen = 1; gen <= 9; gen++) {
      const runtime = new BattleRuntime({
        ...small(['Shadow Ball']),
        format: `gen${gen}customgame`,
      });
      try {
        expect(runtime.state().moves[0]!.category).toBe(gen <= 3 ? 'Physical' : 'Special');
        runtime.choose({ type: 'move', idx: 0 });
      } finally {
        runtime.destroy();
      }
    }
  });
  it('supports adjusted level, persistent starting weather and Struggle', () => {
    const runtime = new BattleRuntime({
      ...small(['Splash'], ['Splash']),
      format: 'gen3customgame@@@Adjust Level = 50',
      options: { startingWeather: 'raindance' },
    });
    try {
      expect(runtime.initial().protocol).toContain('|-weather|RainDance');
    } finally {
      runtime.destroy();
    }
    const exhausted = new BattleRuntime({ ...small(['Splash'], ['Splash']), turnCap: 100 });
    try {
      for (let i = 0; i < 64; i++) exhausted.choose({ type: 'move', idx: 0 });
      expect(exhausted.state().moves[0]!.id).toBe('struggle');
      expect(exhausted.state().moves[0]!.disabled).toBe(false);
      exhausted.choose({ type: 'move', idx: 0 });
    } finally {
      exhausted.destroy();
    }
  });
  it('starts with every modifier rule and applies inverse damage and type immunities', () => {
    const setup = small(['Tackle'], ['Splash']);
    setup.p2.team = [{ species: 'Gengar', moves: ['Splash'] }];
    const normal = new BattleRuntime(setup);
    const inverse = new BattleRuntime({
      ...setup,
      format: buildFormat('gen3', [
        { kind: 'itemClause' },
        { kind: 'sleepClause' },
        { kind: 'speciesClause' },
        { kind: 'inverse' },
      ]),
    });
    try {
      expect(normal.choose({ type: 'move', idx: 0 }).state.r[0]!.hp).toBe(
        normal.state().r[0]!.maxhp,
      );
      const result = inverse.choose({ type: 'move', idx: 0 });
      expect(result.state.r[0]!.hp).toBeLessThan(result.state.r[0]!.maxhp);
      expect(result.protocol).toContain('|-supereffective|p2a: Gengar');
      const replay = new BattleRuntime({
        ...setup,
        format: buildFormat('gen3', [{ kind: 'inverse' }]),
      });
      try {
        expect(replay.replay([{ type: 'move', idx: 0 }]).state.r).toEqual(result.state.r);
      } finally {
        replay.destroy();
      }
    } finally {
      normal.destroy();
      inverse.destroy();
    }
  });
});

describe('damage spike and RNG isolation', () => {
  function damageBattle() {
    return new Battle({
      formatid: Dex.formats.get('gen3customgame').id,
      seed: '1,2,3,4',
      p1: {
        name: 'Player',
        team: [
          {
            species: 'Starmie',
            name: 'Starmie',
            ability: 'Natural Cure',
            nature: 'Timid',
            moves: ['Surf', 'Thunderbolt', 'Ice Beam'],
            evs: { spa: 252, spe: 252 },
          } as PokemonSet,
        ],
      },
      p2: {
        name: 'Opponent',
        team: [
          {
            species: 'Blastoise',
            name: 'Blastoise',
            ability: 'Torrent',
            nature: 'Modest',
            moves: ['Surf', 'Ice Beam'],
            evs: { hp: 252, spa: 252 },
          } as PokemonSet,
        ],
      },
    });
  }
  it('matches calculator ranges on the initial Gen 3 damage matrix', () => {
    const battle = damageBattle();
    try {
      for (const [attacker, defender] of [
        [battle.p1.active[0]!, battle.p2.active[0]!],
        [battle.p2.active[0]!, battle.p1.active[0]!],
      ]) {
        for (const move of attacker!.moves) {
          const query = { battle, attacker: attacker!, defender: defender!, move };
          expect(simDamage(query)).toEqual(calcDamage(query));
        }
      }
    } finally {
      battle.destroy();
    }
  });
  it('AI forecasting leaves complete battle state and RNG sequence unchanged', () => {
    const battle = damageBattle();
    try {
      const before = JSON.stringify(battle.toJSON());
      const seed = battle.prng.getSeed();
      const future = battle.prng.clone();
      for (let i = 0; i < 10; i++)
        simDamage({
          battle,
          attacker: battle.p1.active[0]!,
          defender: battle.p2.active[0]!,
          move: 'Surf',
        });
      expect(JSON.stringify(battle.toJSON())).toBe(before);
      expect(battle.prng.getSeed()).toBe(seed);
      for (let i = 0; i < 20; i++) expect(battle.prng.random()).toBe(future.random());
    } finally {
      battle.destroy();
    }
  });
  it('also isolates absorption hooks that write logs, heal and mutate effect state', () => {
    const battle = damageBattle();
    try {
      const defender = battle.p2.active[0]!;
      defender.ability = battle.dex.abilities.get('Water Absorb').id;
      defender.hp -= 30;
      const before = JSON.stringify(battle.toJSON());
      expect(
        simDamage({ battle, attacker: battle.p1.active[0]!, defender, move: 'Surf' }),
      ).toMatchObject({ min: 0, max: 0, effectiveness: 0 });
      expect(JSON.stringify(battle.toJSON())).toBe(before);
    } finally {
      battle.destroy();
    }
  });
  it('forecasts a Gen 5 Choice item move', () => {
    const battle = new Battle({
      formatid: Dex.formats.get('gen5customgame').id,
      seed: '1,2,3,4',
      p1: {
        name: 'Player',
        team: [
          {
            species: 'Accelgor',
            name: 'Accelgor',
            ability: 'Unburden',
            item: 'Choice Scarf',
            nature: 'Timid',
            moves: ['Bug Buzz'],
            evs: { spa: 252, spe: 252 },
          } as PokemonSet,
        ],
      },
      p2: {
        name: 'Opponent',
        team: [
          {
            species: 'Blissey',
            name: 'Blissey',
            ability: 'Natural Cure',
            nature: 'Bold',
            moves: ['Splash'],
          } as PokemonSet,
        ],
      },
    });
    try {
      if (battle.requestState === 'teampreview') battle.makeChoices('team 1', 'team 1');
      const range = simDamage({
        battle,
        attacker: battle.p1.active[0]!,
        defender: battle.p2.active[0]!,
        move: 'Bug Buzz',
      });
      expect(range.max).toBeGreaterThan(0);
    } finally {
      battle.destroy();
    }
  });
  it('matches the calculator across Gen 3 type, ability, item, status, boost and weather cases', () => {
    const cases = [
      ['Machamp', 'Guts', 'Cross Chop', 'Leftovers', 'Snorlax', 'Immunity', 'brn', ''],
      ['Metagross', 'Clear Body', 'Meteor Mash', 'Choice Band', 'Blastoise', 'Torrent', '', ''],
      [
        'Alakazam',
        'Synchronize',
        'Fire Punch',
        'Twisted Spoon',
        'Skarmory',
        'Keen Eye',
        '',
        'sunnyday',
      ],
      [
        'Starmie',
        'Natural Cure',
        'Surf',
        'Mystic Water',
        'Tyranitar',
        'Sand Stream',
        '',
        'raindance',
      ],
      ['Pikachu', 'Static', 'Thunderbolt', 'Light Ball', 'Blastoise', 'Torrent', '', ''],
      ['Snorlax', 'Immunity', 'Shadow Ball', '', 'Gengar', 'Levitate', '', ''],
      ['Snorlax', 'Immunity', 'Earthquake', '', 'Gengar', 'Levitate', '', ''],
      ['Houndoom', 'Flash Fire', 'Fire Blast', 'Charcoal', 'Houndoom', 'Flash Fire', '', ''],
      ['Starmie', 'Natural Cure', 'Thunderbolt', '', 'Jolteon', 'Volt Absorb', '', ''],
      ['Blastoise', 'Torrent', 'Surf', '', 'Lapras', 'Water Absorb', '', ''],
      ['Gengar', 'Levitate', 'Explosion', '', 'Snorlax', 'Immunity', '', ''],
      ['Blissey', 'Natural Cure', 'Seismic Toss', '', 'Snorlax', 'Immunity', '', ''],
    ];
    for (const [species, ability, move, item, target, targetAbility, status, weather] of cases) {
      const set = (species: string, ability: string, item: string) =>
        ({
          name: species,
          species,
          ability,
          item,
          nature: 'Serious',
          level: 100,
          moves: [move!],
        }) as PokemonSet;
      const battle = new Battle({
        formatid: Dex.formats.get('gen3customgame').id,
        seed: '1,2,3,4',
        p1: { name: 'Player', team: [set(species!, ability!, item!)] },
        p2: { name: 'Opponent', team: [set(target!, targetAbility!, '')] },
      });
      try {
        const attacker = battle.p1.active[0]!;
        const defender = battle.p2.active[0]!;
        if (status) attacker.setStatus(status);
        if (weather) battle.field.setWeather(weather, attacker);
        for (const boost of [0, 2, -1]) {
          attacker.boosts.atk = boost;
          attacker.boosts.spa = boost;
          const query = { battle, attacker, defender, move: move! };
          expect(simDamage(query), `${species}/${move} into ${target}, boost ${boost}`).toEqual(
            calcDamage(query),
          );
        }
      } finally {
        battle.destroy();
      }
    }
  });
});
