#!/usr/bin/env node
/**
 * Promote a user to admin or developer against a specific env DB.
 *
 * Usage:
 *   npm run auth:promote:admin -- you@example.com
 *   npm run auth:promote:admin:staging -- you@example.com
 *   npm run auth:promote:developer:prod -- you@example.com
 *
 * Direct:
 *   node scripts/auth-promote.mjs <admin|developer> [local|staging|prod] <email>
 *   node scripts/auth-promote.mjs <admin|developer> <email>   # local
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';
import { normalizeEnvName } from './lib/env-files.mjs';

const role = process.argv[2];
let envArg = process.argv[3];
let email = process.argv[4];

if (email === undefined && envArg?.includes('@')) {
  email = envArg;
  envArg = 'local';
}

const roles = new Set(['admin', 'developer']);
if (!role || !roles.has(role) || !email) {
  console.error(
    'Usage: node scripts/auth-promote.mjs <admin|developer> [local|staging|prod] <email>',
  );
  process.exit(1);
}

const env = normalizeEnvName(envArg ?? 'local');
console.log(`[auth:promote:${role}] env=${env} email=${email}`);

const result = spawnSync(process.execPath, ['scripts/auth-grant-role.mjs', email, role], {
  stdio: 'inherit',
  cwd: fromRoot(),
  env: { ...process.env, ENCORE_ENV: env },
});
process.exit(result.status ?? 1);
