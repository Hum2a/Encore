#!/usr/bin/env node
/**
 * Ops: set a user's application role (user | admin | developer).
 *
 * Usage:
 *   ENCORE_ENV=staging npm run auth:grant-role -- you@example.com developer
 *
 * Prefer the promote shortcuts for elevation:
 *   npm run auth:promote:admin:staging -- you@example.com
 *   npm run auth:promote:developer:prod -- you@example.com
 */
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';

const email = process.argv[2];
const role = process.argv[3];
const allowed = new Set(['user', 'admin', 'developer']);

if (!email || !role || !allowed.has(role)) {
  console.error('Usage: npm run auth:grant-role -- <email> <user|admin|developer>');
  process.exit(1);
}

const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');
console.log(`[auth:grant-role] env=${encoreEnv} role=${role} email=${email}`);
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
    await tx`SELECT set_config('app.allow_role_change', 'on', true)`;
    return tx`
      UPDATE users
      SET role = ${role}, updated_at = now()
      WHERE lower(email) = lower(${email})
      RETURNING id, email, role
    `;
  });
  if (!rows.length) {
    console.error(`No user found for ${email}`);
    process.exit(1);
  }
  console.log('[auth:grant-role]', rows[0]);
} finally {
  await sql.end({ timeout: 5 });
}
