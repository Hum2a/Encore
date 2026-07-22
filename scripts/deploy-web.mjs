#!/usr/bin/env node
/**
 * Deprecated: web ships as Static Assets on the unified Worker.
 * Forwards to `node scripts/deploy.mjs <env>`.
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const arg = process.argv[2] ?? 'staging';
const env = arg === 'prod' ? 'production' : arg;
console.log(`deploy-web — redirecting to unified deploy (${env})…`);
const result = spawnSync(process.execPath, ['scripts/deploy.mjs', env], {
  stdio: 'inherit',
  cwd: fromRoot(),
});
process.exit(result.status ?? 1);
