#!/usr/bin/env node
/**
 * Generate Weave pool entries (JSON + optional Neon insert).
 *
 * Usage:
 *   npm run pool:generate
 *   npm run pool:generate -- --easy=20 --medium=20 --hard=10 --out=reports/weave-pool.json --pin-days=14
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePoolEntries } from '@encore/pool-generator';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = {
    easy: 20,
    medium: 20,
    hard: 10,
    out: 'reports/weave-pool.json',
    pinDays: 0,
    writeDb: false,
  };
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const [key, raw] = arg.slice(2).split('=');
    if (key === 'out' && raw) out.out = raw;
    if (key === 'easy' && raw) out.easy = Number(raw);
    if (key === 'medium' && raw) out.medium = Number(raw);
    if (key === 'hard' && raw) out.hard = Number(raw);
    if (key === 'pin-days' && raw) out.pinDays = Number(raw);
    if (key === 'write-db') out.writeDb = true;
  }
  return out;
}

async function maybeWriteDb(entries, pinDays) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log('DATABASE_URL unset — skipped Neon insert');
    return;
  }
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  const ids = [];
  for (const e of entries) {
    const rows = await sql`
      INSERT INTO puzzle_pool (game_id, difficulty, encoded_puzzle, generator_version, quality_score)
      VALUES (${e.gameId}, ${e.difficulty}, ${e.encodedPuzzle}, ${e.generatorVersion}, ${e.qualityScore})
      RETURNING id
    `;
    ids.push({ id: rows[0].id, difficulty: e.difficulty, seed: e.seed });
  }
  console.log(`Inserted ${ids.length} pool rows`);

  if (pinDays > 0) {
    const today = new Date();
    let pinned = 0;
    for (let d = 0; d < pinDays; d++) {
      const dt = new Date(today);
      dt.setUTCDate(today.getUTCDate() + d);
      const iso = dt.toISOString().slice(0, 10);
      for (const difficulty of ['easy', 'medium', 'hard']) {
        const pick = ids.find((x) => x.difficulty === difficulty);
        if (!pick) continue;
        await sql`
          INSERT INTO daily_index (game_id, date, difficulty, pool_id, seed)
          VALUES ('weave', ${iso}, ${difficulty}, ${pick.id}, ${pick.seed})
          ON CONFLICT (game_id, date, difficulty)
          DO UPDATE SET pool_id = EXCLUDED.pool_id, seed = EXCLUDED.seed
        `;
        pinned += 1;
      }
    }
    console.log(`Pinned ${pinned} daily_index rows`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const entries = [
    ...generatePoolEntries({ difficulty: 'easy', count: opts.easy }),
    ...generatePoolEntries({ difficulty: 'medium', count: opts.medium }),
    ...generatePoolEntries({ difficulty: 'hard', count: opts.hard }),
  ];
  const outPath = resolve(root, opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        gameId: 'weave',
        generatorVersion: 1,
        createdAt: new Date().toISOString(),
        puzzles: entries,
      },
      null,
      2,
    ),
  );
  console.log(`Wrote ${entries.length} entries → ${outPath}`);
  if (opts.writeDb || opts.pinDays > 0) {
    await maybeWriteDb(entries, opts.pinDays);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
