#!/usr/bin/env node
/**
 * Summit content compiler: validates content/ with the full @pkmn/sim
 * TeamValidator, freezes new versions into src/generated/ and appends
 * content-changelog.md lines.
 *
 *   npm run summit:content                     compile and freeze
 *   npm run summit:content -- --check          CI: fail if anything would change
 *   npm run summit:content -- --seed-coverage  add new ids to mechanics-coverage.json as pending
 *   npm run summit:content -- --date=2026-11-01
 */
import { runContentCompiler } from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
const dateArg = args.find((a) => a.startsWith('--date='))?.slice('--date='.length);
const unknown = args.filter(
  (a) => !['--check', '--seed-coverage'].includes(a) && !a.startsWith('--date='),
);
if (unknown.length) {
  console.error(`Unknown argument(s): ${unknown.join(' ')}`);
  process.exit(2);
}

const result = await runContentCompiler({
  packageDir: fromRoot('packages/game-summit'),
  mode: args.includes('--check') ? 'check' : 'write',
  seedCoverage: args.includes('--seed-coverage'),
  date: dateArg ?? new Date().toISOString().slice(0, 10),
});

for (const warning of result.warnings) console.warn(`warning: ${warning}`);
for (const error of result.errors) console.error(`error: ${error}`);
if (result.coverageSeeded.length) {
  console.log(`Seeded ${result.coverageSeeded.length} coverage id(s) as pending.`);
}
for (const line of result.changelog) console.log(`changelog ${line}`);
if (!result.ok) {
  console.error(
    `summit:content failed with ${result.errors.length} error(s); nothing was written.`,
  );
  process.exit(1);
}
console.log(
  `summit:content - ok (${result.written.length} written, ${result.unchanged.length} unchanged)` +
    (result.written.length ? `\n  ${result.written.join('\n  ')}` : ''),
);
