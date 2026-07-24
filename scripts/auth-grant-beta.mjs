#!/usr/bin/env node
/**
 * Ops: grant or revoke beta tester membership (`users.is_beta_tester`).
 *
 * Usage:
 *   ENCORE_ENV=staging npm run auth:grant-beta -- you@example.com
 *   ENCORE_ENV=staging npm run auth:revoke-beta -- you@example.com
 *   ENCORE_ENV=prod npm run auth:grant-beta:prod -- you@example.com
 */
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';

const email = process.argv[2];
const mode = (process.argv[3] ?? 'grant').toLowerCase();
const grant = mode !== 'revoke' && mode !== 'false' && mode !== '0';

if (!email) {
  console.error('Usage: npm run auth:grant-beta -- <email> [grant|revoke]');
  process.exit(1);
}

const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');
console.log(
  `[auth:grant-beta] env=${encoreEnv} isBetaTester=${grant} email=${email}`,
);
const envPath = resolveDotEnvPath(encoreEnv);
if (envPath && existsSync(envPath)) {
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

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL missing (set ENCORE_ENV or DATABASE_URL)');
  process.exit(1);
}

const sql = postgres(url, { max: 1, ssl: 'require' });
try {
  const rows = await sql.begin(async (tx) => {
    await tx`SELECT set_config('app.allow_beta_change', 'on', true)`;
    return tx`
      UPDATE users
      SET is_beta_tester = ${grant}, updated_at = now()
      WHERE lower(email) = lower(${email})
      RETURNING id, email, is_beta_tester
    `;
  });
  if (!rows.length) {
    console.error(`No user found for ${email}`);
    process.exit(1);
  }
  console.log('[auth:grant-beta]', rows[0]);
} finally {
  await sql.end({ timeout: 5 });
}
