import { BattleRuntime } from '@encore/battle-engine/runtime';
import { describe, expect, it } from 'vitest';
import { battleSetup, PLAYER_NAME } from './battle-setup.js';
import { summitGameModule } from './summit-module.js';

const { puzzle } = summitGameModule.generate({ seed: 'setup-test', difficulty: 'medium' });

describe('battleSetup', () => {
  it('builds the worker init payload from the pinned content', () => {
    const setup = battleSetup(puzzle, 2);
    expect(setup).toMatchObject({
      engineVersion: '@pkmn/sim@0.10.11',
      format: 'gen3customgame',
      options: {},
      seed: puzzle.battleSeed,
      p1: { name: PLAYER_NAME, lead: 2 },
      p2: { name: 'Red', lead: 0, ai: { profile: 'greedy', seed: puzzle.aiSeed } },
    });
    expect(setup.p1.team.map((s) => s.species)).toHaveLength(6);
    expect(setup.p2.team[0]!.species).toBe('Pikachu');
  });

  it('starts a real battle with the chosen lead in front', () => {
    const runtime = new BattleRuntime(battleSetup(puzzle, 3));
    try {
      expect(runtime.initial().state.pa).toBe(3);
    } finally {
      runtime.destroy();
    }
  });

  it('rejects a lead outside the team', () => {
    expect(() => battleSetup(puzzle, 6)).toThrow(/outside the team/);
  });
});
