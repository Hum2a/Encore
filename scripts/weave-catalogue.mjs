#!/usr/bin/env node
/**
 * Build a static Weave practice catalogue from the generator.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePoolEntries } from '@encore/pool-generator';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = { easy: 40, medium: 40, hard: 20, out: 'apps/web/public/catalogues/weave-v1.json' };
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const [key, raw] = arg.slice(2).split('=');
    if (key === 'out' && raw) out.out = raw;
    if (key === 'easy' && raw) out.easy = Number(raw);
    if (key === 'medium' && raw) out.medium = Number(raw);
    if (key === 'hard' && raw) out.hard = Number(raw);
  }
  return out;
}

const opts = parseArgs(process.argv.slice(2));
const puzzles = [];
let n = 0;
for (const [difficulty, count] of [
  ['easy', opts.easy],
  ['medium', opts.medium],
  ['hard', opts.hard],
]) {
  const entries = generatePoolEntries({
    difficulty,
    count,
    seedPrefix: `weave-cat-v1-${difficulty}`,
  });
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const token = `weave-cat-v1-${difficulty}-${String(i).padStart(4, '0')}`;
    puzzles.push({
      id: n + 1,
      token,
      difficulty,
      seed: token,
      encoded: e.encodedPuzzle,
      generatorVersion: e.generatorVersion,
      qualityScore: e.qualityScore,
    });
    n += 1;
  }
}

const outPath = resolve(root, opts.out);
mkdirSync(dirname(outPath), { recursive: true });
const counts = {
  easy: puzzles.filter((p) => p.difficulty === 'easy').length,
  medium: puzzles.filter((p) => p.difficulty === 'medium').length,
  hard: puzzles.filter((p) => p.difficulty === 'hard').length,
  total: puzzles.length,
};
writeFileSync(
  outPath,
  JSON.stringify(
    {
      gameId: 'weave',
      version: 'weave-v1',
      generatorVersion: 1,
      createdAt: new Date().toISOString(),
      counts,
      puzzles,
    },
    null,
    2,
  ),
);
console.log(`Wrote ${n} Weave catalogue puzzles → ${outPath}`);
