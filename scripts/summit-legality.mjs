#!/usr/bin/env node
/**
 * Summit custom set builder: write packages/game-summit/src/generated/legality-gen3.json
 * (species with mirrored Gen 3 sprites, their Gen 3 abilities and learnable
 * moves, and Gen 3 items) from the full simulator dex. Re-run after
 * `summit:assets` adds species.
 *
 *   npm run summit:legality
 *   npm run summit:legality -- --check     CI: fail if the file would change
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { buildLegalityData } from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

const manifest = JSON.parse(
  readFileSync(fromRoot('packages/game-summit/src/generated/sprites-manifest.json'), 'utf8'),
);
const out = fromRoot('packages/game-summit/src/generated/legality-gen3.json');
const body = `${JSON.stringify(buildLegalityData(manifest))}\n`;
if (process.argv.includes('--check')) {
  const current = existsSync(out) ? readFileSync(out, 'utf8') : '';
  if (current !== body) {
    console.error('legality-gen3.json is out of date. Run "npm run summit:legality".');
    process.exit(1);
  }
  console.log('summit:legality - up to date');
} else {
  writeFileSync(out, body);
  const data = JSON.parse(body);
  console.log(
    `summit:legality - ${data.species.length} species, ${data.moves.length} moves, ${data.items.length} items; ` +
      `${(body.length / 1024).toFixed(0)} KB raw, ${(gzipSync(body).length / 1024).toFixed(0)} KB gzip`,
  );
}
