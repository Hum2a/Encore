#!/usr/bin/env node
/**
 * Full local reset: truncate all app data, ensure migrations, optionally reseed.
 *
 *   npm run db:reset
 *   npm run db:reset -- seed
 *   npm run db:reset -- preview
 *
 * Production is blocked (same as db:clear:all).
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';
import { normalizeEnvName } from './lib/env-files.mjs';

const args = process.argv.slice(2).filter((a) => a && a !== '--');
const wantSeed = args.includes('seed') || args.includes('--seed');
const preview = args.includes('preview') || args.includes('--preview') || args.includes('dry-run');
const yes = args.includes('yes') || args.includes('--yes') || args.includes('-y');

const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');

if (encoreEnv === 'production') {
  console.error('db:reset — blocked on production. Use Neon branch / restore instead.');
  process.exit(1);
}

const clearArgs = ['all'];
if (preview) clearArgs.push('preview');
else if (encoreEnv === 'local' || yes) clearArgs.push('yes');
else {
  console.error(
    `db:reset — ${encoreEnv} requires yes. Re-run: ENCORE_ENV=${encoreEnv} npm run db:reset -- yes`,
  );
  process.exit(1);
}

function run(cmd, cmdArgs) {
  const result = spawnSync(cmd, cmdArgs, {
    stdio: 'inherit',
    cwd: fromRoot(),
    env: process.env,
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log(`db:reset — env=${encoreEnv}${preview ? ' [preview]' : ''}${wantSeed ? ' +seed' : ''}`);

run('node', ['scripts/db-clear.mjs', ...clearArgs]);

if (preview) {
  console.log('db:reset — preview only (skipped migrate/seed)');
  process.exit(0);
}

run('node', ['scripts/db-migrate.mjs']);

if (wantSeed) {
  run('node', ['scripts/db-seed.mjs']);
  console.log('db:reset — cleared, migrated, seeded');
} else {
  console.log('db:reset — cleared + migrated (empty). Optional: npm run db:seed');
}
