import { describe, expect, it } from 'vitest';
import { fixtureSetup } from './__fixtures__/setups.js';
import { BattleRuntime } from './runtime.js';
import type { Action, BattleSetup } from './types.js';

function play(setup: BattleSetup, actions: Action[]) {
  const runtime = new BattleRuntime(setup);
  try {
    const initial = runtime.initial();
    const steps = actions.map((action) => runtime.choose(action));
    return { initial, steps };
  } finally {
    runtime.destroy();
  }
}

describe('player damage forecasts', () => {
  const setup = fixtureSetup(3);
  const actions: Action[] = [
    { type: 'move', idx: 0 },
    { type: 'move', idx: 1 },
    { type: 'move', idx: 0 },
  ];

  it('are opt-in and never change the log or the outcome', () => {
    const plain = play(setup, actions);
    const forecast = play({ ...setup, forecast: true }, actions);
    expect(plain.initial.forecast).toBeUndefined();
    expect(forecast.steps.map((s) => s.record?.logHash)).toEqual(
      plain.steps.map((s) => s.record?.logHash),
    );
    expect(forecast.steps.at(-1)!.state).toEqual(plain.steps.at(-1)!.state);
  });

  it('cover every damaging move with ordered, bounded ranges', () => {
    const { initial } = play({ ...setup, forecast: true }, []);
    const forecast = initial.forecast!;
    const damaging = initial.state.moves
      .map((move, idx) => ({ move, idx }))
      .filter(({ move }) => move.category !== 'Status');
    expect(forecast.map((f) => f.idx)).toEqual(damaging.map((d) => d.idx));
    for (const f of forecast) {
      expect(f.min).toBeLessThanOrEqual(f.max);
      expect(f.percentMin).toBeLessThanOrEqual(f.percentMax);
      expect(f.percentMax).toBeLessThanOrEqual(100);
      expect(f.percentMin).toBeGreaterThanOrEqual(0);
    }
  });

  it('are computed once after a replay, matching a live battle', () => {
    const live = play({ ...setup, forecast: true }, actions);
    const runtime = new BattleRuntime({ ...setup, forecast: true });
    try {
      const replayed = runtime.replay(
        actions,
        live.steps.map((s) => s.record!.logHash),
      );
      expect(replayed.forecast).toEqual(live.steps.at(-1)!.forecast);
    } finally {
      runtime.destroy();
    }
  });
});
