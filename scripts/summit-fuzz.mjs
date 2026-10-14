#!/usr/bin/env node
/**
 * Summit battle fuzz (section 14): random pool teams vs the flagship trainer,
 * random-legal and greedy bots. Fails on any throw, a battle past the turn
 * cap, HP out of range, a missing or doubled result, or ANY protocol kind the
 * translator does not know.
 *
 *   npm run summit:fuzz -- --battles 10000            (nightly)
 *   npm run summit:fuzz -- --battles 500              (CI sample)
 *   options: --start N, --workers N (default: CPU count - 1, max 8)
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { emptyReport, mergeReports, runFuzz } from '@encore/game-summit/node';

if (!isMainThread) {
  parentPort.postMessage(runFuzz(workerData));
} else {
  const args = process.argv.slice(2);
  const value = (name, fallback) => {
    const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
    if (i === -1) return fallback;
    const raw = args[i].includes('=') ? args[i].split('=')[1] : args[i + 1];
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) {
      console.error(`--${name} must be a non-negative integer`);
      process.exit(2);
    }
    return n;
  };
  const battles = value('battles', 10_000);
  const start = value('start', 0);
  const workers = Math.max(
    1,
    Math.min(value('workers', Math.min(8, availableParallelism() - 1)), battles || 1),
  );

  const began = performance.now();
  const chunk = Math.ceil(battles / workers);
  const jobs = [];
  for (let w = 0; w < workers; w++) {
    const from = start + w * chunk;
    const count = Math.min(chunk, start + battles - from);
    if (count <= 0) continue;
    jobs.push(
      new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), {
          workerData: { start: from, battles: count },
        });
        worker.once('message', resolve);
        worker.once('error', reject);
      }),
    );
  }
  const report = (await Promise.all(jobs)).reduce(mergeReports, emptyReport());
  const seconds = ((performance.now() - began) / 1000).toFixed(1);
  const unknown = Object.entries(report.unknownKinds);

  console.log(
    `summit:fuzz - ${report.battles} battles in ${seconds}s on ${workers} worker(s): ` +
      `${report.outcomes.won} won, ${report.outcomes.lost} lost, ${report.outcomes.tie} tie; ` +
      `mean ${(report.turns.total / Math.max(1, report.battles - report.failures.length)).toFixed(1)} turns, max ${report.turns.max}.`,
  );
  for (const [kind, count] of unknown) console.error(`unknown protocol kind "${kind}" x${count}`);
  for (const failure of report.failures.slice(0, 20)) {
    console.error(
      `battle ${failure.index} (${failure.bot}) ${failure.encoded ?? ''}: ${failure.error}`,
    );
  }
  if (report.failures.length > 20)
    console.error(`... and ${report.failures.length - 20} more failures`);
  if (report.failures.length || unknown.length) process.exit(1);
}
