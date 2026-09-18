#!/usr/bin/env node
/**
 * Batch-generate Glyph practice catalogues (classic / Duo / Trio).
 *
 * Usage:
 *   npm run glyph:catalogue
 *   npm run glyph:catalogue -- --preset=classic
 *   npm run glyph:catalogue -- --preset=duo --easy=10 --medium=10 --hard=5
 *   npm run glyph:catalogue -- --all
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { practiceSeed } from '@encore/engine-core';
import {
  glyphDuoGameModule,
  glyphGameModule,
  glyphTrioGameModule,
} from '@encore/game-glyph';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PRESETS = {
  classic: {
    gameId: 'glyph',
    version: 'glyph-v1',
    tokenPrefix: 'glyph-cat-v1',
    module: glyphGameModule,
    out: 'apps/web/public/catalogues/glyph-v1.json',
  },
  duo: {
    gameId: 'glyph-duo',
    version: 'glyph-duo-v1',
    tokenPrefix: 'glyph-duo-cat-v1',
    module: glyphDuoGameModule,
    out: 'apps/web/public/catalogues/glyph-duo-v1.json',
  },
  trio: {
    gameId: 'glyph-trio',
    version: 'glyph-trio-v1',
    tokenPrefix: 'glyph-trio-cat-v1',
    module: glyphTrioGameModule,
    out: 'apps/web/public/catalogues/glyph-trio-v1.json',
  },
};

function parseArgs(argv) {
  const out = {
    preset: 'classic',
    all: false,
    easy: 80,
    medium: 80,
    hard: 40,
    out: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    const key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const raw = eq === -1 ? argv[i + 1] : arg.slice(eq + 1);
    if (eq === -1 && raw && !raw.startsWith('--')) i += 1;
    if (key === 'preset' && raw) out.preset = raw;
    if (key === 'all') out.all = true;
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

function tokenFor(prefix, difficulty, index) {
  return `${prefix}-${difficulty}-${pad(index)}`;
}

function buildRow(preset, difficulty, index, id) {
  const token = tokenFor(preset.tokenPrefix, difficulty, index);
  const seed = practiceSeed(preset.gameId, token);
  const { puzzle } = preset.module.generate({
    seed,
    difficulty,
  });
  const graded = preset.module.gradeDifficulty(puzzle);
  return {
    id,
    token,
    difficulty,
    seed,
    generatorVersion: preset.module.generatorVersion,
    encoded: preset.module.encode(puzzle),
    answerCount: puzzle.answers.length,
    qualityScore: graded.score,
    gradedBand: graded.band,
  };
}

function writeCatalogue(presetKey, opts) {
  const preset = PRESETS[presetKey];
  if (!preset) {
    throw new Error(`Unknown Glyph preset ${presetKey} (classic|duo|trio)`);
  }
  const outRel = opts.out && !opts.all ? opts.out : preset.out;
  const puzzles = [];
  let id = 1;
  const started = Date.now();
  const total = opts.easy + opts.medium + opts.hard;
  console.log(`[glyph:catalogue] ${preset.gameId} ${total} puzzles → ${outRel}`);

  for (const [difficulty, count] of [
    ['easy', opts.easy],
    ['medium', opts.medium],
    ['hard', opts.hard],
  ]) {
    for (let index = 0; index < count; index++) {
      puzzles.push(buildRow(preset, difficulty, index, id));
      id += 1;
    }
  }

  const payload = {
    version: preset.version,
    gameId: preset.gameId,
    generatorVersion: preset.module.generatorVersion,
    generatedAt: new Date().toISOString(),
    counts: { easy: opts.easy, medium: opts.medium, hard: opts.hard, total },
    quality: {
      note: 'qualityScore from gradeDifficulty; difficulty is answer-rarity band',
    },
    puzzles,
  };

  const outPath = resolve(root, outRel);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(payload)}\n`, 'utf8');
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[glyph:catalogue] wrote ${puzzles.length} puzzles to ${outPath} (${elapsed}s)`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const keys = opts.all ? Object.keys(PRESETS) : [opts.preset];
  for (const key of keys) {
    writeCatalogue(key, opts);
  }
}

main();
