#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';
import { normalizeEnvName } from './lib/env-files.mjs';

const raw = process.argv[2] ?? 'staging';
const env = normalizeEnvName(raw === 'prod' ? 'production' : raw);
const envFile = env === 'local' ? '.env' : `.env.${env}`;
console.log(`[db:migrate:${raw}] using ${envFile} if present`);

const result = spawnSync('node', ['scripts/db-with-env.mjs', 'node', 'scripts/db-migrate.mjs'], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: { ...process.env, ENCORE_ENV: env },
});
process.exit(result.status ?? 1);
