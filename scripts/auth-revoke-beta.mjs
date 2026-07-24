#!/usr/bin/env node
/**
 * Ops: revoke beta tester membership.
 *
 * Usage:
 *   ENCORE_ENV=staging npm run auth:revoke-beta -- you@example.com
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const email = process.argv[2];
if (!email) {
  console.error('Usage: npm run auth:revoke-beta -- <email>');
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ['scripts/auth-grant-beta.mjs', email, 'revoke'],
  {
    stdio: 'inherit',
    cwd: fromRoot(),
    env: process.env,
  },
);
process.exit(result.status ?? 1);
