#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const result = spawnSync(
  'npx',
  ['vitest', 'run', 'packages/db/src/rls.test.ts'],
  { stdio: 'inherit', cwd: fromRoot(), shell: true },
);
process.exit(result.status ?? 1);
