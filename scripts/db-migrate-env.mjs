#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const env = process.argv[2] ?? 'staging';
const envFile = env === 'prod' || env === 'production' ? '.env.production' : `.env.${env}`;
console.log(`[db:migrate:${env}] using ${envFile} if present`);

const result = spawnSync('node', ['scripts/db-with-env.mjs', 'node', 'scripts/db-migrate.mjs'], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: { ...process.env, ENCORE_ENV: env },
});
process.exit(result.status ?? 1);
