#!/usr/bin/env node
/**
 * Summit engine performance on the production build (section 13): engine
 * ready, turn resolution and a 100-turn replay, measured in Chromium with CPU
 * throttling as a stand-in for a mid-range Android phone. Real-device numbers
 * are still taken by hand (see packages/battle-engine/README.md).
 *
 *   npm run summit:perf -- --throttle 4 --runs 5
 *
 * Needs `npm run build -w @encore/web` first (the script serves apps/web/dist).
 */
/* global Worker -- used inside page.evaluate, which runs in the browser */
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { getAi } from '@encore/battle-engine';
import { makeRng, practiceSeed } from '@encore/engine-core';
import { battleSetup, generateSummit, summitContent } from '@encore/game-summit';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (i === -1) return fallback;
  return Number(args[i].includes('=') ? args[i].split('=')[1] : args[i + 1]);
};
const throttle = opt('throttle', 4);
const runs = opt('runs', 5);
const port = opt('port', 4179);

const engine = readdirSync(fromRoot('apps/web/dist/assets')).find((f) =>
  /^battle-engine-.*\.js$/.test(f),
);
if (!engine) {
  console.error(
    'No battle-engine chunk in apps/web/dist. Run `npm run build -w @encore/web` first.',
  );
  process.exit(1);
}

// A long journal for the replay check: the first heuristic-vs-Red practice
// battle (deterministic seeds) with 100+ actions, else the longest of 400.
function battleFor(token) {
  const { puzzle } = generateSummit(summitContent, 'summit', practiceSeed('summit', token));
  const setup = battleSetup(puzzle, 0);
  const runtime = new BattleRuntime(setup);
  const rng = makeRng(`perf-bot:${token}`);
  let state = runtime.initial().state;
  const actions = [];
  while (state.outcome === 'playing' && actions.length < 400) {
    const action = getAi('heuristic')(runtime.aiContext('p1', rng));
    actions.push(action);
    state = runtime.choose(action).state;
  }
  runtime.destroy();
  return { setup, actions };
}
let longest = { setup: null, actions: [] };
for (let i = 0; i < 400 && longest.actions.length < 100; i++) {
  const battle = battleFor(`perf-${i}`);
  if (battle.actions.length > longest.actions.length) longest = battle;
}
const setup = { ...longest.setup, forecast: true };
const actions = longest.actions;

const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
  cwd: fromRoot('apps/web'),
  shell: true,
  stdio: 'ignore',
});
const base = `http://localhost:${port}`;
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    /* not up yet */
  }
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const results = [];
try {
  for (let run = 0; run < runs; run++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    // A static same-origin document: no app code runs (no service worker or redirects).
    await page.goto(`${base}/whats-new.json`);
    const timing = await page.evaluate(
      async ({ url, setup, actions }) => {
        let id = 0;
        const worker = new Worker(url, { type: 'module' });
        let failure = null;
        worker.addEventListener('error', (event) => {
          failure = new Error(`worker error: ${event.message || 'script failed to load'}`);
        });
        const call = (body) =>
          new Promise((resolve, reject) => {
            const msgId = ++id;
            const timer = setTimeout(
              () => reject(failure ?? new Error(`${body.type} timed out`)),
              60_000,
            );
            const onMessage = (event) => {
              if (event.data.id !== msgId) return;
              clearTimeout(timer);
              worker.removeEventListener('message', onMessage);
              if (event.data.ok) resolve(event.data.result);
              else reject(new Error(event.data.error.message));
            };
            worker.addEventListener('message', onMessage);
            worker.postMessage({ ...body, id: msgId, v: 1 });
          });
        const t0 = performance.now();
        await call({ type: 'init', setup });
        const ready = performance.now() - t0;
        const turns = [];
        for (const action of actions.slice(0, 20)) {
          const t = performance.now();
          const result = await call({ type: 'choose', action });
          turns.push(performance.now() - t);
          if (result.state.outcome !== 'playing') break;
        }
        await call({ type: 'init', setup: { ...setup, forecast: false } });
        const r0 = performance.now();
        await call({ type: 'replay', actions });
        const replay = performance.now() - r0;
        worker.terminate();
        turns.sort((a, b) => a - b);
        return {
          ready,
          turnMedian: turns[Math.floor(turns.length / 2)],
          turnP95: turns[Math.floor(turns.length * 0.95)] ?? turns[turns.length - 1],
          replay,
        };
      },
      { url: `${base}/assets/${engine}`, setup, actions },
    );
    results.push(timing);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}

const median = (key) => {
  const sorted = results.map((r) => r[key]).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const row = (label, value, target) =>
  `| ${label} | ${value.toFixed(0)} ms | ${target} | ${value <= Number(target.replace(/\D/g, '')) ? 'met' : 'over'} |`;
console.log(
  [
    `Summit engine perf: production build, Chromium, ${throttle}x CPU throttle, median of ${runs} runs (${actions.length}-action replay).`,
    '',
    '| Measure | Result | Target | |',
    '| ------- | ------ | ------ | - |',
    row('Engine ready (worker start + init, no prefetch)', median('ready'), '<= 1500 ms'),
    row('Turn resolution, median (with forecasts)', median('turnMedian'), '<= 50 ms'),
    row('Turn resolution, p95', median('turnP95'), '<= 50 ms'),
    row(`Replay of ${actions.length} actions`, median('replay'), '<= 500 ms'),
  ].join('\n'),
);
