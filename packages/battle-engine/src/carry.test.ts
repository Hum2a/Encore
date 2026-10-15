import { describe, expect, it } from 'vitest';
import { BattleError } from './errors.js';
import { BattleRuntime } from './runtime.js';
import type { BattleSetup } from './types.js';

/** Two player Pokémon (lead in slot 1) against one trainer Pokémon. */
function setup(extra: Partial<BattleSetup['p1']> = {}, reportPp = true): BattleSetup {
  return {
    format: 'gen3customgame',
    seed: [5, 6, 7, 8],
    reportPp,
    p1: {
      name: 'Player',
      lead: 1,
      team: [
        { species: 'Snorlax', moves: ['Body Slam', 'Rest'] },
        { species: 'Starmie', moves: ['Surf', 'Recover'] },
      ],
      ...extra,
    },
    p2: {
      name: 'Opponent',
      team: [{ species: 'Machamp', moves: ['Cross Chop'] }],
      ai: { profile: 'greedy', seed: 'carry' },
    },
  };
}

describe('gauntlet carry-over (v2)', () => {
  it('reports party PP in snapshots only when asked', () => {
    const runtime = new BattleRuntime(setup());
    try {
      const after = runtime.choose({ type: 'move', idx: 0 }).state;
      const starmie = after.p.find((p) => p.slot === 1)!;
      expect(starmie.pp).toEqual([23, 32]);
      expect(after.p.find((p) => p.slot === 0)!.pp).toEqual([24, 16]);
    } finally {
      runtime.destroy();
    }
    const plain = new BattleRuntime(setup({}, false));
    try {
      expect(plain.state().p[0]!.pp).toBeUndefined();
    } finally {
      plain.destroy();
    }
  });

  it('starts a battle with carried HP, PP and fainted members, by original slot', () => {
    const runtime = new BattleRuntime(
      setup({
        carry: [
          { hp: 0, pp: [24, 16] },
          { hp: 120, pp: [3, 0] },
        ],
      }),
    );
    try {
      const { state, protocol } = runtime.initial();
      const starmie = state.p.find((p) => p.slot === 1)!;
      const snorlax = state.p.find((p) => p.slot === 0)!;
      expect(starmie.hp).toBe(120);
      expect(starmie.pp).toEqual([3, 0]);
      expect(snorlax.fainted).toBe(true);
      expect(state.canSwitch).toBe(false);
      expect(state.moves.map((m) => [m.name, m.pp, m.disabled])).toEqual([
        ['Surf', 3, false],
        ['Recover', 0, true],
      ]);
      expect(protocol).toContain('|switch|p1a: Starmie|Starmie, M|120/261');
    } finally {
      runtime.destroy();
    }
  });

  it('loses when the last carried Pokémon faints', () => {
    const runtime = new BattleRuntime(
      setup({
        carry: [
          { hp: 0, pp: [24, 16] },
          { hp: 1, pp: [1, 0] },
        ],
      }),
    );
    try {
      let state = runtime.state();
      for (let i = 0; state.outcome === 'playing' && i < 20; i++) {
        state = runtime.choose({ type: 'move', idx: 0 }).state;
      }
      expect(state.outcome).toBe('lost');
    } finally {
      runtime.destroy();
    }
  });

  it('rejects a fainted lead and malformed carry', () => {
    const bad = (carry: BattleSetup['p1']['carry']) => () =>
      new BattleRuntime(setup({ carry })).destroy();
    expect(bad([null, { hp: 0, pp: [16, 16] }])).toThrow(BattleError);
    expect(bad([null])).toThrow(/match the team/);
    expect(bad([null, { hp: 9999, pp: [16, 16] }])).toThrow(/carried state/);
    expect(bad([null, { hp: 10, pp: [99, 16] }])).toThrow(/carried PP/);
  });

  it('is deterministic: the same carry gives the same log', () => {
    const run = () => {
      const runtime = new BattleRuntime(setup({ carry: [null, { hp: 150, pp: [10, 5] }] }));
      try {
        runtime.initial();
        return runtime.choose({ type: 'move', idx: 0 }).record!.logHash;
      } finally {
        runtime.destroy();
      }
    };
    expect(run()).toBe(run());
  });
});
