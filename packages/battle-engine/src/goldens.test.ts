import { expect, it } from 'vitest';
import goldens from './__fixtures__/goldens.json';
import { BattleRuntime } from './runtime.js';
import { ENGINE_VERSION } from './version.js';
import type { Action, BattleSetup } from './types.js';
it('pins all twenty scripted journals and replays each recorded hash', () => {
  expect(goldens.engineVersion).toBe(ENGINE_VERSION);
  expect(goldens.fixtures).toHaveLength(20);
  for (const fixture of goldens.fixtures) {
    const setup = fixture.setup as BattleSetup;
    const runtime = new BattleRuntime(setup);
    const replay = new BattleRuntime(setup);
    try {
      for (const record of fixture.records)
        expect(runtime.choose(record.action as Action).record!.logHash).toBe(record.logHash);
      expect(runtime.state().outcome).toBe(fixture.outcome);
      expect(runtime.state().turn).toBe(fixture.turn);
      expect(
        replay.replay(
          fixture.records.map((r) => r.action as Action),
          fixture.records.map((r) => r.logHash),
        ).state,
      ).toEqual(runtime.state());
    } finally {
      runtime.destroy();
      replay.destroy();
    }
  }
});
