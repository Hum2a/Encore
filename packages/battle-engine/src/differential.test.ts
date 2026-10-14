import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { TeamValidator, type PokemonSet } from '@pkmn/sim';
import { makeRng } from '@encore/engine-core';
import { summitEngineEsbuildStub, summitEngineStub } from '../build/vite-plugin.js';
import { simulatorStub } from '../build/stub-data.js';
import { fixtureSetup } from './__fixtures__/setups.js';
import type { BattleRuntime } from './runtime.js';
import type { Action } from './types.js';

async function bundledRuntime(stripped: boolean): Promise<typeof import('./runtime.js')> {
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL('./runtime.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    minify: true,
    keepNames: true,
    plugins: stripped ? [summitEngineEsbuildStub()] : [],
  });
  return import(
    /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0]!.contents).toString('base64')}`
  );
}
function nextAction(runtime: BattleRuntime, rng: ReturnType<typeof makeRng>): Action {
  const state = runtime.state();
  if (state.needSwitch) return { type: 'switch', idx: rng.pick(state.switches) };
  if (state.canSwitch && rng.next() < 0.1) return { type: 'switch', idx: rng.pick(state.switches) };
  return {
    type: 'move',
    idx: rng.pick(
      state.moves.map((move, idx) => ({ move, idx })).filter(({ move }) => !move.disabled),
    ).idx,
  };
}
describe('stripped/full engine differential and import boundary', () => {
  it('makes Learnsets a load-safe proxy and restricts stubbing to engine ESM data', () => {
    expect(simulatorStub('/x/@pkmn/sim/build/esm/data/learnsets.mjs')).toContain('new Proxy');
    expect(simulatorStub('/x/@pkmn/sim/build/esm/data/mods/gen3/learnsets.mjs')).toContain(
      'new Proxy',
    );
    expect(simulatorStub('/x/@pkmn/sim/build/esm/data/legality.mjs')).toBe(
      'export const Legality = {};',
    );
    expect(simulatorStub('/x/@pkmn/sim/build/esm/data/text/moves.mjs')).toBe(
      'export const MovesText = {};',
    );
    expect(simulatorStub('/x/@other/sim/build/esm/data/learnsets.mjs')).toBeUndefined();
    expect(simulatorStub('/x/@pkmn/sim/build/esm/data/moves.mjs')).toBeUndefined();
    expect(summitEngineStub().enforce).toBe('pre');
  });
  it('keeps sim and calculator out of the browser-facing barrel', async () => {
    const result = await build({
      entryPoints: [fileURLToPath(new URL('./index.ts', import.meta.url))],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      metafile: true,
    });
    expect(
      Object.keys(result.metafile!.inputs).some((file) =>
        /@pkmn\/sim|@smogon\/calc/.test(file.replace(/\\/g, '/')),
      ),
    ).toBe(false);
  });
  it('matches complete protocol, state and hashes on 200 seeded random-legal battles', async () => {
    const [full, stripped] = await Promise.all([bundledRuntime(false), bundledRuntime(true)]);
    const validator = new TeamValidator('gen3ou');
    for (let seed = 0; seed < 200; seed++) {
      const setup = fixtureSetup(seed);
      // A single EV is stat-neutral and satisfies OU's accidental-zero-EV guard.
      for (const set of [...setup.p1.team, ...setup.p2.team]) set.evs = { hp: 1 };
      // Full legality data is used here; never the stubbed validator.
      expect(validator.validateTeam(structuredClone(setup.p1.team) as PokemonSet[])).toBeNull();
      expect(validator.validateTeam(structuredClone(setup.p2.team) as PokemonSet[])).toBeNull();
      const left = new full.BattleRuntime(setup);
      const right = new stripped.BattleRuntime(setup);
      try {
        expect(left.initial(), `seed ${seed} initial`).toEqual(right.initial());
        const rng = makeRng(`legal-choices-${seed}`);
        let actions = 0;
        while (left.state().outcome === 'playing' && actions < 10_000) {
          const action = nextAction(left, rng);
          expect(left.choose(action), `seed ${seed} action ${actions}`).toEqual(
            right.choose(action),
          );
          actions++;
        }
        expect(left.state().outcome).not.toBe('playing');
      } finally {
        left.destroy();
        right.destroy();
      }
    }
  }, 120_000);
  it('fits the separate worker budget as an actual browser bundle', async () => {
    const result = await build({
      entryPoints: [fileURLToPath(new URL('./worker.ts', import.meta.url))],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      minify: true,
      keepNames: true,
      plugins: [summitEngineEsbuildStub()],
    });
    const bytes = result.outputFiles[0]!.contents;
    expect(bytes.length).toBeLessThanOrEqual(2_600_000);
    expect(gzipSync(bytes, { level: 9 }).length).toBeLessThanOrEqual(600_000);
  });
});
