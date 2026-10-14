import { describe, expect, it } from 'vitest';
import { analyzeBattle, type MoveData } from './analysis.js';
import { fixtureSetup } from './__fixtures__/setups.js';
import { BattleRuntime } from './runtime.js';
import { createWorkerHandler } from './worker-handler.js';
import type { BattleReport } from './analysis.js';
import type { Action } from './types.js';

const MOVES: Record<string, MoveData> = {
  Surf: { accuracy: 100, critRatio: 1, secondaryChance: 0, damaging: true },
  Thunderbolt: { accuracy: 100, critRatio: 1, secondaryChance: 10, damaging: true },
  'Hydro Pump': { accuracy: 80, critRatio: 1, secondaryChance: 0, damaging: true },
  Slash: { accuracy: 100, critRatio: 2, secondaryChance: 0, damaging: true },
};
const input = {
  teams: { p: ['Lapras', 'Jolteon'], r: ['Snorlax', 'Gengar'] },
  moveData: (name: string) => MOVES[name],
  generation: 3,
};

describe('analyzeBattle (crafted log)', () => {
  const lines = [
    '|switch|p1a: Lapras|Lapras, L100|400/400',
    '|switch|p2a: Snorlax|Snorlax, L100|500/500',
    '|turn|1',
    '|move|p1a: Lapras|Hydro Pump|p2a: Snorlax',
    '|-miss|p1a: Lapras|p2a: Snorlax',
    '|move|p2a: Snorlax|Slash|p1a: Lapras',
    '|-crit|p1a: Lapras',
    '|-damage|p1a: Lapras|200/400',
    '|turn|2',
    '|move|p1a: Lapras|Surf|p2a: Snorlax',
    '|-damage|p2a: Snorlax|0 fnt',
    '|faint|p2a: Snorlax',
    '|switch|p2a: Gengar|Gengar, L100|300/300',
    '|turn|3',
    '|switch|p1a: Jolteon|Jolteon, L100|300/300',
    '|move|p2a: Gengar|Surf|p1a: Jolteon',
    '|-damage|p1a: Jolteon|150/300',
    '|move|p1a: Jolteon|Thunderbolt|p2a: Gengar',
    '|-damage|p2a: Gengar|60/300',
    '|-status|p2a: Gengar|par',
    '|-damage|p2a: Gengar|30/300|[from] psn',
    '|turn|4',
  ];
  const report = analyzeBattle(lines, input);
  const mon = (side: 'p' | 'r', name: string) =>
    report.mons.find((m) => m.side === side && m.name === name)!;

  it('tracks damage, KOs, crits and misses per Pokémon', () => {
    expect(report.turns).toBe(4);
    expect(mon('p', 'Lapras')).toMatchObject({
      damageDealt: 100,
      damageTaken: 50,
      kos: 1,
      misses: 1,
    });
    expect(mon('r', 'Snorlax')).toMatchObject({ fainted: true, crits: 1, damageDealt: 50 });
    // Indirect damage counts as taken but is not credited to an attacker.
    expect(mon('r', 'Gengar').damageTaken).toBe(90);
    expect(mon('p', 'Jolteon').damageDealt).toBe(80);
  });

  it('picks the MVP and the biggest hit', () => {
    expect(report.mvp).toEqual({ slot: 0, name: 'Lapras' });
    expect(report.biggestHit).toMatchObject({ name: 'Lapras', move: 'Surf', percent: 100 });
  });

  it('compares observed luck with the odds', () => {
    expect(report.luck.player.misses).toEqual({ observed: 1, expected: 0.2 });
    expect(report.luck.player.secondary).toEqual({ observed: 1, expected: 0.1 });
    expect(report.luck.trainer.crits.observed).toBe(1);
    expect(report.luck.trainer.crits.expected).toBeCloseTo(0.2, 1);
    expect(report.luckMeter).toBeGreaterThan(-100);
    expect(report.luckMeter).toBeLessThan(100);
  });
});

describe('runtime.report', () => {
  function playOut(): Action[] {
    const runtime = new BattleRuntime(fixtureSetup(0));
    let state = runtime.initial().state;
    const actions: Action[] = [];
    while (state.outcome === 'playing' && actions.length < 200) {
      const move = state.moves.findIndex((m) => !m.disabled);
      const action: Action =
        state.needSwitch || move < 0
          ? { type: 'switch', idx: Math.min(...state.switches) }
          : { type: 'move', idx: move };
      actions.push(action);
      state = runtime.choose(action).state;
    }
    runtime.destroy();
    return actions;
  }

  it('reports a real battle consistently and deterministically', () => {
    const actions = playOut();
    const runtime = new BattleRuntime(fixtureSetup(0));
    const report = runtime.report(actions);
    const again = runtime.report(actions);
    expect(again).toEqual(report);
    // Every faint was credited to someone or came from indirect damage.
    const fainted = report.mons.filter((m) => m.fainted).length;
    const kos = report.mons.reduce((s, m) => s + m.kos, 0);
    expect(kos).toBeLessThanOrEqual(fainted);
    expect(fainted).toBeGreaterThan(0);
    // Damage dealt by one side never exceeds what the other side took.
    for (const side of ['p', 'r'] as const) {
      const dealt = report.mons
        .filter((m) => m.side === side)
        .reduce((s, m) => s + m.damageDealt, 0);
      const taken = report.mons
        .filter((m) => m.side !== side)
        .reduce((s, m) => s + m.damageTaken, 0);
      expect(dealt).toBeLessThanOrEqual(taken + 0.5);
    }
    // The live runtime is untouched by reporting.
    expect(runtime.state().turn).toBe(1);
    runtime.destroy();
  });

  it('is served by the worker without disturbing the current battle', () => {
    const handler = createWorkerHandler();
    const actions = playOut();
    handler({ id: 1, v: 1, type: 'init', setup: fixtureSetup(0) });
    const reply = handler({ id: 2, v: 1, type: 'report', setup: fixtureSetup(0), actions });
    expect(reply.ok).toBe(true);
    const report = (reply as { result: BattleReport }).result;
    const setup = fixtureSetup(0);
    expect(report.mons).toHaveLength(setup.p1.team.length + setup.p2.team.length);
    const next = handler({ id: 3, v: 1, type: 'choose', action: actions[0]! });
    expect(next.ok).toBe(true);
  });
});
