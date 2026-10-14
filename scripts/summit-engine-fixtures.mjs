#!/usr/bin/env node
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BattleRuntime } from '../packages/battle-engine/dist/runtime.js';
import { ENGINE_VERSION } from '../packages/battle-engine/dist/version.js';
import { importSource, summitRoot } from './lib/summit-engine-build.mjs';
const file = resolve(summitRoot, 'packages/battle-engine/src/__fixtures__/goldens.json');
if (existsSync(file) && !process.argv.includes('--update'))
  throw new Error(
    'Pinned fixtures exist. Use --update only after reviewing a deliberate engine change.',
  );
const { fixtureSetup, scriptedAction } = await importSource(
  'packages/battle-engine/src/__fixtures__/setups.ts',
);
const fixtures = [];
for (let i = 0; i < 20; i++) {
  const setup = { ...fixtureSetup(i), engineVersion: ENGINE_VERSION };
  const runtime = new BattleRuntime(setup);
  const records = [];
  try {
    let state = runtime.state();
    for (let j = 0; state.outcome === 'playing' && j < 1000; j++) {
      const result = runtime.choose(scriptedAction(state, j));
      records.push({ action: result.record.action, logHash: result.record.logHash });
      state = result.state;
    }
    if (state.outcome === 'playing') throw new Error('Fixture did not finish');
    fixtures.push({ setup, records, outcome: state.outcome, turn: state.turn });
  } finally {
    runtime.destroy();
  }
}
writeFileSync(file, `${JSON.stringify({ engineVersion: ENGINE_VERSION, fixtures }, null, 2)}\n`);
console.log(`[fixtures] wrote ${fixtures.length} pinned journals to ${file}`);
