#!/usr/bin/env node
/**
 * Env-scoped beta grant/revoke (mirrors auth-promote).
 *
 * Usage:
 *   node scripts/auth-beta-env.mjs grant staging you@example.com
 *   node scripts/auth-beta-env.mjs revoke production you@example.com
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';
import { normalizeEnvName } from './lib/env-files.mjs';

const action = process.argv[2];
let envArg = process.argv[3];
let email = process.argv[4];

if (email === undefined && envArg?.includes('@')) {
  email = envArg;
  envArg = 'local';
}

if ((action !== 'grant' && action !== 'revoke') || !email) {
  console.error(
    'Usage: node scripts/auth-beta-env.mjs <grant|revoke> [local|staging|prod] <email>',
  );
  process.exit(1);
}

const env = normalizeEnvName(envArg ?? 'local');
const script =
  action === 'revoke' ? 'scripts/auth-revoke-beta.mjs' : 'scripts/auth-grant-beta.mjs';
console.log(`[auth:${action}-beta] env=${env} email=${email}`);

const result = spawnSync(process.execPath, [script, email], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: { ...process.env, ENCORE_ENV: env },
});
process.exit(result.status ?? 1);
