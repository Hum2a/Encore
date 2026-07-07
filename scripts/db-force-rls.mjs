#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

console.log('[db:force-rls] applying RLS policies…');
const result = spawnSync('node', ['scripts/db-migrate.mjs'], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: process.env,
});
process.exit(result.status ?? 1);
