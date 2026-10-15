#!/usr/bin/env node
/**
 * Summit balance report (section 14): for each date, the day's six against the
 * challenge trainer, played by a greedy bot and the `heuristic` competent bot
 * on rerolled battle seeds. Writes a CSV, a PNG chart and a Markdown summary,
 * and fails when too many dates fall outside the competent bot's win-rate band.
 *
 *   npm run summit:balance -- --days 90 --battles 200          (committed report)
 *   npm run summit:balance -- --days 90 --battles 40 --check   (nightly CI gate)
 *   npm run summit:balance -- --challenge summit-lance        (one challenge; its official days only)
 *   npm run summit:balance -- --difficulty hard               (a tier: same six, the tier's AI;
 *                                                               writes to .../<tier>/, tier band)
 *   options: --start YYYY-MM-DD (default 2026-11-01, the launch date)
 *            --challenge <id> (default summit; others write to docs/summit/balance/<id>/)
 *            --floor 0.15 --ceiling 0.85 --max-outliers 0.05
 *            --workers N (default: CPU count - 1, max 8) --out <dir>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import {
  addDays,
  balanceChartPng,
  balanceCsv,
  balanceGate,
  runBalance,
  TIER_GATES,
} from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

if (!isMainThread) {
  parentPort.postMessage(runBalance(workerData));
} else {
  const args = process.argv.slice(2);
  const raw = (name) => {
    const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
    if (i === -1) return undefined;
    return args[i].includes('=') ? args[i].split('=')[1] : args[i + 1];
  };
  const int = (name, fallback) => {
    const v = raw(name);
    if (v === undefined) return fallback;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1) {
      console.error(`--${name} must be a positive integer`);
      process.exit(2);
    }
    return n;
  };
  const rate = (name, fallback) => {
    const v = raw(name);
    if (v === undefined) return fallback;
    const n = Number(v);
    if (!(n >= 0 && n <= 1)) {
      console.error(`--${name} must be between 0 and 1`);
      process.exit(2);
    }
    return n;
  };
  const start = raw('start') ?? '2026-11-01';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    console.error('--start must be YYYY-MM-DD');
    process.exit(2);
  }
  const days = int('days', 90);
  const battles = int('battles', 200);
  const workers = Math.max(
    1,
    Math.min(int('workers', Math.min(8, availableParallelism() - 1)), days),
  );
  const tier = raw('difficulty') ?? 'medium';
  if (!TIER_GATES[tier]) {
    console.error('--difficulty must be easy, medium or hard');
    process.exit(2);
  }
  const base = TIER_GATES[tier];
  const gate = {
    ...base,
    floor: rate('floor', base.floor),
    ceiling: rate('ceiling', base.ceiling),
    maxOutlierShare: rate('max-outliers', base.maxOutlierShare),
  };
  const challengeId = raw('challenge') ?? 'summit';
  const challengeDir =
    challengeId === 'summit' ? 'docs/summit/balance' : `docs/summit/balance/${challengeId}`;
  const outDir =
    raw('out') ?? fromRoot(tier === 'medium' ? challengeDir : `${challengeDir}/${tier}`);
  const check = args.includes('--check');

  const began = performance.now();
  const per = Math.ceil(days / workers);
  const parts = await Promise.all(
    Array.from({ length: workers }, (_, w) => {
      const offset = w * per;
      const count = Math.min(per, days - offset);
      if (count <= 0) return Promise.resolve([]);
      return new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), {
          workerData: { start: addDays(start, offset), days: count, battles, challengeId, tier },
        });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }),
  );
  const rows = parts
    .flat()
    .sort((a, b) => a.date.localeCompare(b.date) || a.bot.localeCompare(b.bot));
  const result = balanceGate(rows, gate);
  const seconds = ((performance.now() - began) / 1000).toFixed(0);

  const byBot = (bot) => rows.filter((r) => r.bot === bot);
  const mean = (list) => list.reduce((s, r) => s + r.winRate, 0) / Math.max(1, list.length);
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  const end = addDays(start, days - 1);
  const summary = [
    `# Summit balance report: ${challengeId}${tier === 'medium' ? '' : ` (${tier})`}, ${start} to ${end}`,
    '',
    `${result.dates} official dates in ${days} days x ${battles} battles per bot (rerolled battle and AI seeds on each date's official six), ${seconds} s on ${workers} workers.`,
    '',
    `- Gate: the \`${gate.bot}\` bot's win rate must sit within ${pct(gate.floor)}-${pct(gate.ceiling)} on all but ${pct(gate.maxOutlierShare)} of dates.`,
    `- Result: **${result.pass ? 'PASS' : 'FAIL'}**, ${result.outliers.length} of ${result.dates} dates outside the band (${pct(result.outlierShare)}).`,
    `- Mean win rate: heuristic ${pct(mean(byBot('heuristic')))}, greedy ${pct(mean(byBot('greedy')))}.`,
    '',
    'Chart (`balance.png`): heuristic win rate per date as bars (red outside the band), greedy as orange marks, the band shaded green.',
    '',
    ...(result.outliers.length
      ? [
          '| Date | Heuristic win rate | Team |',
          '| ---- | ------------------ | ---- |',
          ...result.outliers.map((r) => `| ${r.date} | ${pct(r.winRate)} | ${r.team} |`),
        ]
      : ['No outlier dates.']),
    '',
  ].join('\n');

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'balance.csv'), balanceCsv(rows));
  writeFileSync(join(outDir, 'balance.png'), balanceChartPng(rows, gate));
  writeFileSync(join(outDir, 'README.md'), summary);
  console.log(summary);
  if (check && !result.pass) process.exit(1);
}
