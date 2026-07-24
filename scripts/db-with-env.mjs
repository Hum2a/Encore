#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';

function loadEnv() {
  const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');
  const envPath = resolveDotEnvPath(encoreEnv);
  if (!envPath || !existsSync(envPath)) {
    console.warn(
      `[db-with-env] no env file for ${encoreEnv} (looked for .env${encoreEnv === 'local' ? '' : '.' + encoreEnv})`,
    );
    return;
  }
  console.log(
    `[db-with-env] loading ${envPath.replace(fromRoot() + '\\', '').replace(fromRoot() + '/', '')}`,
  );
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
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

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('Usage: ENCORE_ENV=staging node scripts/db-with-env.mjs <command> [args…]');
  process.exit(1);
}

const result = spawnSync(command, args, {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: process.env,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
