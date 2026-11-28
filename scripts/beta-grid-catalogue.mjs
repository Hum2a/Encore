#!/usr/bin/env node
/**
 * Batch-generate a closed-beta grid catalogue (Polar, Crest, Rung, Needle, Meld).
 *
 * Usage:
 *   node scripts/beta-grid-catalogue.mjs polar
 *   node scripts/beta-grid-catalogue.mjs crest --easy=2 --medium=2 --hard=1
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crestGameModule } from '@encore/game-crest';
import { meldGameModule } from '@encore/game-meld';
import { needleGameModule } from '@encore/game-needle';
import { polarGameModule } from '@encore/game-polar';
import { rungGameModule } from '@encore/game-rung';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const MODULES = {
  polar: polarGameModule,
  crest: crestGameModule,
  rung: rungGameModule,
  needle: needleGameModule,
  meld: meldGameModule,
};

function parseArgs(argv) {
  const out = {
    game: argv.find((arg) => !arg.startsWith('--')) ?? '',
    easy: 40,
    medium: 40,
    hard: 20,
    out: '',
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
  if (!out.out && out.game) out.out = `apps/web/public/catalogues/${out.game}-v1.json`;
  return out;
}

function pad(n) {
  return String(n).padStart(4, '0');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const mod = MODULES[opts.game];
  if (!mod) {
    console.error(
      `[beta-grid:catalogue] unknown game "${opts.game}". Use polar, crest, rung, needle, or meld.`,
    );
    process.exit(1);
  }
  const puzzles = [];
  let id = 1;
  const started = Date.now();
  const total = opts.easy + opts.medium + opts.hard;
  console.log(`[${opts.game}:catalogue] generating ${total} puzzles → ${opts.out}`);

  for (const [difficulty, count] of [
    ['easy', opts.easy],
    ['medium', opts.medium],
    ['hard', opts.hard],
  ]) {
    for (let index = 0; index < count; index++) {
      const token = `${opts.game}-cat-v1-${difficulty}-${pad(index)}`;
      const { puzzle } = mod.generate({ seed: token, difficulty });
      const graded = mod.gradeDifficulty(puzzle);
      puzzles.push({
        id,
        token,
        difficulty,
        seed: token,
        generatorVersion: mod.generatorVersion,
        encoded: mod.encode(puzzle),
        qualityScore: graded.score,
        gradedBand: graded.band,
      });
      id += 1;
      if (puzzles.length % 20 === 0 || puzzles.length === total) {
        const elapsed = ((Date.now() - started) / 1000).toFixed(1);
        console.log(`[${opts.game}:catalogue] ${puzzles.length}/${total} (${elapsed}s)`);
      }
    }
  }

  const payload = {
    version: `${opts.game}-v1`,
    gameId: opts.game,
    generatorVersion: mod.generatorVersion,
    generatedAt: new Date().toISOString(),
    counts: { easy: opts.easy, medium: opts.medium, hard: opts.hard, total },
    puzzles,
  };

  const outPath = resolve(root, opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(payload)}\n`, 'utf8');
  console.log(`[${opts.game}:catalogue] wrote ${puzzles.length} puzzles to ${outPath}`);
}

main().catch((err) => {
  console.error('[beta-grid:catalogue] failed:', err);
  process.exit(1);
});
