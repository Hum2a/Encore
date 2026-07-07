#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const result = spawnSync(
  'npx',
  ['drizzle-kit', 'generate', '--config', 'packages/db/drizzle.config.ts'],
  { stdio: 'inherit', cwd: fromRoot(), shell: true },
);
process.exit(result.status ?? 1);
