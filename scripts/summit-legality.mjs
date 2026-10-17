#!/usr/bin/env node
/**
 * Summit set builders.
 *
 * Writes the sandbox snapshot (species with mirrored Gen 3 sprites) and one
 * full-dex snapshot per ruleset for the staff builder.
 *
 *   npm run summit:legality
 *   npm run summit:legality -- --check     CI: fail if a file would change
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildAdminLegalityData, buildLegalityData } from '@encore/game-summit/node';
import { RULESET_IDS } from '@encore/game-summit';
import { fromRoot } from './lib/paths.mjs';

const generated = fromRoot('packages/game-summit/src/generated');
const distGenerated = fromRoot('packages/game-summit/dist/src/generated');
const manifest = JSON.parse(readFileSync(join(generated, 'sprites-manifest.json'), 'utf8'));

const files = [
  ['legality-gen3.json', buildLegalityData(manifest)],
  ...RULESET_IDS.map((id) => [`admin-legality-${id}.json`, buildAdminLegalityData(id)]),
];

const check = process.argv.includes('--check');
let stale = false;
for (const [name, data] of files) {
  const body = `${JSON.stringify(data)}\n`;
  const out = join(generated, name);
  if (check) {
    const current = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (current !== body) {
      console.error(`${name} is out of date. Run "npm run summit:legality".`);
      stale = true;
    }
    continue;
  }
  writeFileSync(out, body);
  if (existsSync(distGenerated)) {
    mkdirSync(distGenerated, { recursive: true });
    copyFileSync(out, join(distGenerated, name));
  }
  console.log(
    `summit:legality - ${name}: ${data.species.length} species, ${data.moves.length} moves, ${data.items.length} items; ` +
      `${(body.length / 1024).toFixed(0)} KB raw, ${(gzipSync(body).length / 1024).toFixed(0)} KB gzip`,
  );
}
if (check) {
  if (stale) process.exit(1);
  console.log('summit:legality - up to date');
}
