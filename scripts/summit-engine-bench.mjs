#!/usr/bin/env node
import { performance } from 'node:perf_hooks';
import { gzipSync } from 'node:zlib';
import { BattleRuntime } from '../packages/battle-engine/dist/runtime.js';
import { engineBundle, importSource } from './lib/summit-engine-build.mjs';
const { fixtureSetup, scriptedAction } = await importSource(
  'packages/battle-engine/src/__fixtures__/setups.ts',
);
const inits = [];
const turns = [];
let actionCount = 0;
for (let i = 0; i < 20; i++) {
  const start = performance.now();
  const runtime = new BattleRuntime(fixtureSetup(i));
  inits.push(performance.now() - start);
  try {
    let state = runtime.state();
    const turnTimes = new Map();
    for (let j = 0; state.outcome === 'playing' && j < 1000; j++) {
      const action = scriptedAction(state, j);
      const turn = state.turn;
      const before = performance.now();
      state = runtime.choose(action).state;
      turnTimes.set(turn, (turnTimes.get(turn) ?? 0) + performance.now() - before);
      actionCount++;
    }
    turns.push(...turnTimes.values());
  } finally {
    runtime.destroy();
  }
}
const mean = (values) => (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2);
const p95 = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.95)].toFixed(2);
console.log(
  `[bench] Node ${process.version}, 20 scripted 3v3 battles; init mean ${mean(inits)}ms / p95 ${p95(inits)}ms; per-turn mean ${mean(turns)}ms / p95 ${p95(turns)}ms (${turns.length} turns / ${actionCount} actions)`,
);
for (const [name, options] of [
  ['full native', { stripped: false }],
  ['stubbed native', {}],
  ['stubbed calculator', { calculator: true }],
]) {
  const bytes = await engineBundle(options);
  console.log(
    `[bench] ${name}: ${bytes.length} bytes raw / ${gzipSync(bytes, { level: 9 }).length} bytes gzip`,
  );
}
