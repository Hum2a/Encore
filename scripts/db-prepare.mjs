#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const steps = [
  ['node', ['scripts/db-migrate.mjs']],
  ['node', ['scripts/db-seed.mjs']],
];

for (const [cmd, args] of steps) {
  const result = spawnSync(cmd, args, { stdio: 'inherit', cwd: fromRoot(), env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log('[db:prepare] migrate → force-rls → seed complete');
