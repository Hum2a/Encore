#!/usr/bin/env node
/**
 * Batch-generate a Stitch practice catalogue (deterministic tokens).
 *
 * Usage:
 *   npm run stitch:catalogue
 *   npm run stitch:catalogue -- --easy=10 --medium=10 --hard=5 --out=apps/web/public/catalogues/stitch-v2.json
 */
import { availableParallelism } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { stitchGameModule } from '@encore/game-stitch';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workerPath = resolve(dirname(fileURLToPath(import.meta.url)), 'stitch-catalogue-worker.mjs');

function parseArgs(argv) {
  const out = {
    easy: 400,
    medium: 400,
    hard: 200,
    out: 'apps/web/public/catalogues/stitch-v2.json',
    concurrency: Math.max(1, Math.min(8, availableParallelism())),
  };
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const [key, raw] = arg.slice(2).split('=');
    if (key === 'out' && raw) out.out = raw;
    if (key === 'easy' && raw) out.easy = Number(raw);
    if (key === 'medium' && raw) out.medium = Number(raw);
    if (key === 'hard' && raw) out.hard = Number(raw);
    if (key === 'concurrency' && raw) out.concurrency = Number(raw);
  }
  return out;
}

function runJob(job) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerPath, { workerData: job });
    worker.on('message', (msg) => resolve(msg));
    worker.on('error', reject);
    worker.on('exit', (code) => {
      if (code !== 0) reject(new Error(`Worker exited ${code} for ${job.difficulty}#${job.index}`));
    });
  });
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next;
      next += 1;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const jobs = [];
  let id = 1;
  for (const [difficulty, count] of [
    ['easy', opts.easy],
    ['medium', opts.medium],
    ['hard', opts.hard],
  ]) {
    for (let index = 0; index < count; index++) {
      jobs.push({ difficulty, index, id });
      id += 1;
    }
  }

  const total = jobs.length;
  const started = Date.now();
  let done = 0;
  console.log(
    `[stitch:catalogue] generating ${total} puzzles (concurrency=${opts.concurrency}) → ${opts.out}`,
  );

  const puzzles = await mapPool(jobs, opts.concurrency, async (job) => {
    const row = await runJob(job);
    done += 1;
    if (done % 25 === 0 || done === total) {
      const elapsed = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`[stitch:catalogue] ${done}/${total} (${elapsed}s) last=${row.token}`);
    }
    return row;
  });

  // Soft band gate: keep puzzles; warn when grader band ≠ requested (size-based bands).
  let bandMismatch = 0;
  for (const row of puzzles) {
    if (row.gradedBand && row.gradedBand !== row.difficulty) bandMismatch += 1;
  }
  if (bandMismatch > 0) {
    console.warn(
      `[stitch:catalogue] ${bandMismatch}/${total} puzzles have grader band ≠ requested (expected with soft size/clue bands)`,
    );
  }

  const payload = {
    version: 'stitch-v2',
    gameId: 'stitch',
    generatorVersion: stitchGameModule.generatorVersion,
    generatedAt: new Date().toISOString(),
    counts: { easy: opts.easy, medium: opts.medium, hard: opts.hard, total },
    quality: {
      bandMismatch,
      note: 'qualityScore from gradeDifficulty; bands are size/clue targets',
    },
    puzzles,
  };

  const outPath = resolve(root, opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(payload)}\n`, 'utf8');
  console.log(`[stitch:catalogue] wrote ${puzzles.length} puzzles to ${outPath}`);
}

main().catch((err) => {
  console.error('[stitch:catalogue] failed:', err);
  process.exit(1);
});
