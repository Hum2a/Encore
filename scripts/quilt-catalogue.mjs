#!/usr/bin/env node
/**
 * Batch-generate a Quilt practice catalogue (deterministic tokens).
 *
 * Usage:
 *   npm run quilt:catalogue
 *   npm run quilt:catalogue -- --easy=10 --medium=10 --hard=5 --out=apps/web/public/catalogues/quilt-v1.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { quiltGameModule } from '@encore/game-quilt';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = {
    easy: 400,
    medium: 400,
    hard: 200,
    out: 'apps/web/public/catalogues/quilt-v1.json',
  };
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

function pad(n) {
  return String(n).padStart(4, '0');
}

function tokenFor(difficulty, index) {
  // Match Stitch/Weave: zero-based padded index (easy-0000 …).
  return `quilt-cat-v1-${difficulty}-${pad(index)}`;
}

function buildRow(difficulty, index, id) {
  const token = tokenFor(difficulty, index);
  const { puzzle, solution } = quiltGameModule.generate({
    seed: token,
    difficulty,
  });
  const graded = quiltGameModule.gradeDifficulty(puzzle);
  return {
    id,
    token,
    difficulty,
    seed: token,
    generatorVersion: quiltGameModule.generatorVersion,
    encoded: quiltGameModule.encode(puzzle),
    regionCount: puzzle.clues.length,
    qualityScore: graded.score,
    gradedBand: graded.band,
    solutionRegions: solution.regions.length,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const puzzles = [];
  let id = 1;
  const started = Date.now();
  const total = opts.easy + opts.medium + opts.hard;
  console.log(`[quilt:catalogue] generating ${total} puzzles → ${opts.out}`);

  for (const [difficulty, count] of [
    ['easy', opts.easy],
    ['medium', opts.medium],
    ['hard', opts.hard],
  ]) {
    for (let index = 0; index < count; index++) {
      puzzles.push(buildRow(difficulty, index, id));
      id += 1;
      if (puzzles.length % 25 === 0 || puzzles.length === total) {
        const elapsed = ((Date.now() - started) / 1000).toFixed(1);
        console.log(
          `[quilt:catalogue] ${puzzles.length}/${total} (${elapsed}s) last=${puzzles[puzzles.length - 1].token}`,
        );
      }
    }
  }

  let bandMismatch = 0;
  for (const row of puzzles) {
    if (row.gradedBand && row.gradedBand !== row.difficulty) bandMismatch += 1;
  }
  if (bandMismatch > 0) {
    console.warn(
      `[quilt:catalogue] ${bandMismatch}/${total} puzzles have grader band ≠ requested (soft size bands)`,
    );
  }

  const payload = {
    version: 'quilt-v1',
    gameId: 'quilt',
    generatorVersion: quiltGameModule.generatorVersion,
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
  console.log(`[quilt:catalogue] wrote ${puzzles.length} puzzles to ${outPath}`);
}

main().catch((err) => {
  console.error('[quilt:catalogue] failed:', err);
  process.exit(1);
});
