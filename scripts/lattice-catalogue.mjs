#!/usr/bin/env node
/**
 * Batch-generate a Lattice practice catalogue (deterministic tokens).
 *
 * Usage:
 *   npm run lattice:catalogue
 *   npm run lattice:catalogue -- --easy=10 --medium=10 --hard=5 --out=apps/web/public/catalogues/lattice-v1.json
 *
 * Note: pass counts after `--`. On some npm versions prefer spaced flags:
 *   npm run lattice:catalogue -- --easy 10 --medium 10 --hard 5
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latticeGameModule } from '@encore/game-lattice';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = {
    easy: 400,
    medium: 400,
    hard: 200,
    out: 'apps/web/public/catalogues/lattice-v1.json',
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    const key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const raw = eq === -1 ? argv[i + 1] : arg.slice(eq + 1);
    if (eq === -1 && raw && !raw.startsWith('--')) i += 1;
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
  // Match Stitch/Weave/Quilt: zero-based padded index (easy-0000 …).
  return `lattice-cat-v1-${difficulty}-${pad(index)}`;
}

function givenCount(puzzle) {
  return puzzle.givens.filter((g) => g > 0).length;
}

function buildRow(difficulty, index, id) {
  const token = tokenFor(difficulty, index);
  const { puzzle, solution } = latticeGameModule.generate({
    seed: token,
    difficulty,
  });
  const graded = latticeGameModule.gradeDifficulty(puzzle);
  return {
    id,
    token,
    difficulty,
    seed: token,
    generatorVersion: latticeGameModule.generatorVersion,
    encoded: latticeGameModule.encode(puzzle),
    givenCount: givenCount(puzzle),
    qualityScore: graded.score,
    gradedBand: graded.band,
    solutionFilled: solution.grid.filter((d) => d > 0).length,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const puzzles = [];
  let id = 1;
  const started = Date.now();
  const total = opts.easy + opts.medium + opts.hard;
  console.log(`[lattice:catalogue] generating ${total} puzzles → ${opts.out}`);

  for (const [difficulty, count] of [
    ['easy', opts.easy],
    ['medium', opts.medium],
    ['hard', opts.hard],
  ]) {
    for (let index = 0; index < count; index++) {
      puzzles.push(buildRow(difficulty, index, id));
      id += 1;
      if (puzzles.length % 50 === 0 || puzzles.length === total) {
        const elapsed = ((Date.now() - started) / 1000).toFixed(1);
        console.log(
          `[lattice:catalogue] ${puzzles.length}/${total} (${elapsed}s) last=${puzzles[puzzles.length - 1].token}`,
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
      `[lattice:catalogue] ${bandMismatch}/${total} puzzles have grader band ≠ requested (soft given-count bands)`,
    );
  }

  const payload = {
    version: 'lattice-v1',
    gameId: 'lattice',
    generatorVersion: latticeGameModule.generatorVersion,
    generatedAt: new Date().toISOString(),
    counts: { easy: opts.easy, medium: opts.medium, hard: opts.hard, total },
    quality: {
      bandMismatch,
      note: 'qualityScore from gradeDifficulty; bands are given-count targets',
    },
    puzzles,
  };

  const outPath = resolve(root, opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(payload)}\n`, 'utf8');
  console.log(`[lattice:catalogue] wrote ${puzzles.length} puzzles to ${outPath}`);
}

main().catch((err) => {
  console.error('[lattice:catalogue] failed:', err);
  process.exit(1);
});
