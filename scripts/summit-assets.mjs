#!/usr/bin/env node
/**
 * Mirror Summit sprites from Pokémon Showdown (fallbacks: gen3, gen5, dex,
 * PokeAPI FireRed/LeafGreen) into apps/web/public/summit/sprites/ and write
 * sprites-manifest.json. Needs normal internet access; only missing files are
 * downloaded.
 *
 *   npm run summit:assets
 *   npm run summit:assets -- --styles gen3frlg,gen3rs,gen5ani,ani
 *   npm run summit:assets -- --check      offline: everything mirrored and intact
 *   npm run summit:assets -- --refresh    re-download every file
 */
import { syncSprites } from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
let styles = [];
let check = false;
let refresh = false;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--styles') styles = (args[++i] ?? '').split(',');
  else if (arg.startsWith('--styles=')) styles = arg.slice('--styles='.length).split(',');
  else if (arg === '--check') check = true;
  else if (arg === '--refresh') refresh = true;
  else {
    console.error(`Unknown argument: ${arg}`);
    process.exit(2);
  }
}

const verbose = process.env.SUMMIT_ASSETS_VERBOSE === '1';
const result = await syncSprites({
  packageDir: fromRoot('packages/game-summit'),
  publicDir: fromRoot('apps/web/public'),
  styles: styles.map((s) => s.trim()).filter(Boolean),
  mode: check ? 'check' : 'write',
  refresh,
  fetch: (url, init) => fetch(url, init),
  log: verbose ? (line) => console.log(line) : undefined,
});

for (const line of result.fallbacks) console.log(`fallback ${line}`);
for (const error of result.errors) console.error(`error: ${error}`);
if (!result.ok) {
  console.error(`summit:assets failed with ${result.errors.length} error(s).`);
  process.exit(1);
}
console.log(
  `summit:assets - ok (${result.requests} sprites: ${result.downloaded.length} downloaded, ${result.reused} already mirrored, ${result.fallbacks.length} fallbacks)`,
);
