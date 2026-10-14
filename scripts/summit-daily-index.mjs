#!/usr/bin/env node
/**
 * Pre-validated Summit daily index (section 4.3, ADR 0024 addendum): for each
 * date, simulate the competent bot on the day's fair-day candidates and pin
 * the first attempt whose win rate sits inside the band. Append-only: dates
 * already in packages/game-summit/src/generated/daily-index.json never change
 * (they only re-simulate their pinned attempt). The win rate of every date
 * goes to generated/daily-index-stats.json for /admin/summit.
 *
 *   npm run summit:daily-index -- --start 2026-11-01 --days 365
 *   options: --battles 40 --floor 0.2 --ceiling 0.8 --workers N --challenge <id> (default summit)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { addDays, buildDailyIndex } from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

if (!isMainThread) {
  parentPort.postMessage(buildDailyIndex(workerData));
} else {
  const args = process.argv.slice(2);
  const raw = (name) => {
    const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
    if (i === -1) return undefined;
    return args[i].includes('=') ? args[i].split('=')[1] : args[i + 1];
  };
  const num = (name, fallback) => (raw(name) === undefined ? fallback : Number(raw(name)));
  const start = raw('start') ?? '2026-11-01';
  const challengeId = raw('challenge') ?? 'summit';
  const days = num('days', 365);
  const battles = num('battles', 40);
  const floor = num('floor', 0.2);
  const ceiling = num('ceiling', 0.8);
  const workers = Math.max(
    1,
    Math.min(num('workers', Math.min(8, availableParallelism() - 1)), days),
  );
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !(days > 0) || !(battles > 0) || !(floor < ceiling)) {
    console.error('Usage: --start YYYY-MM-DD --days N --battles N --floor 0-1 --ceiling 0-1');
    process.exit(2);
  }

  const file = fromRoot('packages/game-summit/src/generated/daily-index.json');
  const index = JSON.parse(readFileSync(file, 'utf8'));
  const began = performance.now();
  // Interleave dates across workers so slow (many-candidate) days spread out.
  const per = Math.ceil(days / workers);
  const parts = await Promise.all(
    Array.from({ length: workers }, (_, w) => {
      const offset = w * per;
      const count = Math.min(per, days - offset);
      if (count <= 0) return Promise.resolve([]);
      return new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), {
          workerData: {
            start: addDays(start, offset),
            days: count,
            battles,
            floor,
            ceiling,
            pinned: index,
            challengeId,
          },
        });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }),
  );
  const entries = parts.flat().sort((a, b) => a.date.localeCompare(b.date));

  let added = 0;
  let kept = 0;
  for (const entry of entries) {
    index[entry.key] ??= {};
    if (index[entry.key][entry.date] !== undefined) {
      kept++;
      continue;
    }
    index[entry.key][entry.date] = entry.attempt;
    added++;
  }
  // Stable key order so the frozen file diffs cleanly.
  const sorted = Object.fromEntries(
    Object.keys(index)
      .sort()
      .map((key) => [
        key,
        Object.fromEntries(
          Object.keys(index[key])
            .sort()
            .map((d) => [d, index[key][d]]),
        ),
      ]),
  );
  writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n');

  // Win rates (0-1, 3 dp) for the admin preview; recomputed each run.
  const statsFile = fromRoot('packages/game-summit/src/generated/daily-index-stats.json');
  const stats = JSON.parse(readFileSync(statsFile, 'utf8'));
  for (const entry of entries) {
    stats[entry.key] ??= {};
    stats[entry.key][entry.date] = Math.round(entry.winRate * 1000) / 1000;
  }
  const sortedStats = Object.fromEntries(
    Object.keys(stats)
      .sort()
      .map((key) => [
        key,
        Object.fromEntries(
          Object.keys(stats[key])
            .sort()
            .map((d) => [d, stats[key][d]]),
        ),
      ]),
  );
  writeFileSync(statsFile, JSON.stringify(sortedStats, null, 2) + '\n');

  const fallbacks = entries.filter((e) => e.fallback);
  const seconds = ((performance.now() - began) / 1000).toFixed(0);
  const summary = [
    `# Summit daily index: ${challengeId}, ${start} to ${addDays(start, days - 1)}`,
    '',
    `${entries.length} dates, ${battles} competent-bot battles per candidate, band ${floor * 100}%-${ceiling * 100}%, ${seconds} s on ${workers} workers. ${added} dates added, ${kept} already pinned (unchanged).`,
    '',
    `- Candidates simulated per date: mean ${(entries.reduce((s, e) => s + e.candidatesTried, 0) / Math.max(1, entries.length)).toFixed(2)}.`,
    `- Dates with no candidate in the band (closest to 50% kept): ${fallbacks.length}.`,
    `- Win rate of the pinned battle: mean ${((entries.reduce((s, e) => s + e.winRate, 0) / Math.max(1, entries.length)) * 100).toFixed(1)}%, range ${(Math.min(...entries.map((e) => e.winRate)) * 100).toFixed(1)}%-${(Math.max(...entries.map((e) => e.winRate)) * 100).toFixed(1)}% (generated/daily-index-stats.json).`,
    ...fallbacks.map(
      (e) => `  - ${e.date}: attempt ${e.attempt}, ${(e.winRate * 100).toFixed(1)}%`,
    ),
    '',
  ].join('\n');
  const outDir = fromRoot('docs/summit/balance');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, challengeId === 'summit' ? 'daily-index.md' : `daily-index-${challengeId}.md`),
    summary,
  );
  console.log(summary);
}
