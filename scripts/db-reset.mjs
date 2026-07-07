#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

console.warn(
  '[db:reset] drop + reseed not implemented for Neon — run db:migrate + db:seed on a fresh branch',
);
const result = spawnSync('node', ['scripts/db-prepare.mjs'], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: process.env,
});
process.exit(result.status ?? 1);
