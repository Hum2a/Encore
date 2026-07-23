#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';
import { resolveDotEnvPath } from './lib/env-files.mjs';

function loadEnv() {
  const envPath = resolveDotEnvPath(process.env.ENCORE_ENV ?? 'local');
  if (!envPath || !existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1);
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

const result = spawnSync('npx', ['vitest', 'run', 'packages/db/src/rls.test.ts'], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: process.env,
  shell: true,
});
process.exit(result.status ?? 1);
