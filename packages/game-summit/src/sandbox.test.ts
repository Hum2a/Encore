import { describe, expect, it } from 'vitest';
import { battleSetup } from './battle-setup.js';
import { createSummitModule } from './summit-module.js';
import { puzzleProblem } from './encode.js';
import { puzzleContext } from './generate.js';
import { summitContent } from './registry/content.js';
import {
  SANDBOX_CHALLENGE_ID,
  sandboxCatalog,
  sandboxContent,
  sandboxProblem,
  sandboxPuzzle,
  type SandboxConfig,
} from './sandbox.js';

const { pools, trainers } = sandboxCatalog();
const pool = pools[0]!;
const config: SandboxConfig = {
  pool: `${pool.id}@${pool.version}`,
  setIds: pool.sets.slice(0, 3).map((s) => s.id),
  trainer: `${trainers[0]!.id}@${trainers[0]!.version}`,
  modifiers: [{ kind: 'sleepClause' }],
  lead: 1,
  seed: 'sandbox-test',
};

describe('sandbox', () => {
  it('lists the published pools and trainers', () => {
    expect(pools.map((p) => p.id)).toContain('gen3-classic');
    expect(trainers.map((t) => t.id)).toContain('red');
  });

  it('builds a playable puzzle on a synthetic challenge', () => {
    const puzzle = sandboxPuzzle(config);
    const content = sandboxContent(config);
    expect(puzzle.challengeId).toBe(SANDBOX_CHALLENGE_ID);
    expect(puzzleProblem(content, puzzle)).toBeNull();
    const context = puzzleContext(content, puzzle);
    expect(context.team.map((s) => s.id)).toEqual(config.setIds);
    expect(context.challenge.modifiers).toEqual([{ kind: 'sleepClause' }]);
    const setup = battleSetup(puzzle, puzzle.defaultLead, content);
    expect(setup.p1.team).toHaveLength(3);
    expect(setup.p1.lead).toBe(1);
    // The same reducer and module as the dailies.
    const mod = createSummitModule(SANDBOX_CHALLENGE_ID, content);
    expect(mod.decode(mod.encode(puzzle))).toEqual(puzzle);
  });

  it('is deterministic per seed', () => {
    expect(sandboxPuzzle(config)).toEqual(sandboxPuzzle(config));
    expect(sandboxPuzzle({ ...config, seed: 'other' }).battleSeed).not.toEqual(
      sandboxPuzzle(config).battleSeed,
    );
  });

  it('never touches the frozen content', () => {
    sandboxContent(config);
    expect(summitContent.list('challenge').some((c) => c.id === SANDBOX_CHALLENGE_ID)).toBe(false);
  });

  it('rejects bad configs', () => {
    expect(sandboxProblem({ ...config, setIds: [] })).toMatch(/1 to 6/);
    expect(sandboxProblem({ ...config, setIds: [config.setIds[0]!, config.setIds[0]!] })).toMatch(
      /once/,
    );
    expect(sandboxProblem({ ...config, setIds: ['missingno'], lead: 0 })).toMatch(
      /not in this pool/,
    );
    expect(sandboxProblem({ ...config, lead: 3 })).toMatch(/lead/);
    expect(sandboxProblem({ ...config, trainer: 'nobody@1' })).toMatch(/unknown/);
    expect(
      sandboxProblem({
        ...config,
        modifiers: [{ kind: 'startingWeather', weather: 'RainDance' }] as never,
      }),
    ).toMatch(/modifier/);
    expect(() => sandboxPuzzle({ ...config, setIds: [] })).toThrow();
  });
});
