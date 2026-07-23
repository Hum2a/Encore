#!/usr/bin/env node
/**
 * Push local Worker secrets from .dev.vars → Cloudflare (wrangler secret put).
 *
 * Usage:
 *   npm run secrets:sync -- staging
 *   npm run secrets:sync -- production
 *   npm run secrets:sync -- all
 *   npm run secrets:sync -- staging preview
 *   npm run secrets:sync:staging
 *   npm run secrets:sync:prod
 *
 * Only allowlisted secret keys are synced. Plain wrangler [vars] (WEB_ORIGIN,
 * ENABLE_ACCOUNTS, EMAIL_FROM, …) are never uploaded as secrets.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fromRoot, root } from './lib/paths.mjs';
import { hasEnvValue, parseEnvKeys } from './lib/env-merge.mjs';
import { maskValue } from './lib/keys.mjs';

/** Keys that belong in Wrangler secrets (not [vars]). */
const SECRET_KEYS = [
  'SESSION_SECRET',
  'BETTER_AUTH_SECRET',
  'DATABASE_URL',
  'RESEND_API_KEY',
  'CRON_SECRET',
];

const ENV_ALIASES = {
  staging: 'staging',
  production: 'production',
  prod: 'production',
  all: 'all',
};

function usage(code = 1) {
  console.error(`secrets:sync — push .dev.vars secrets to Cloudflare Workers

Usage:
  node scripts/secrets-sync.mjs <staging|production|all> [preview]

Reads apps/api/.dev.vars if present, else root .dev.vars.
Syncs: ${SECRET_KEYS.join(', ')}
(Pass "preview" as the second arg to list keys without uploading.)
`);
  process.exit(code);
}

function resolveDevVarsPath() {
  const apiPath = fromRoot('apps/api/.dev.vars');
  const rootPath = fromRoot('.dev.vars');
  if (existsSync(apiPath)) return apiPath;
  if (existsSync(rootPath)) return rootPath;
  return null;
}

function unquote(value) {
  const v = value.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    return v.slice(1, -1);
  }
  return v;
}

function putSecret(name, value, wranglerEnv, dryRun) {
  if (dryRun) {
    console.log(`  [dry-run] ${name} → ${wranglerEnv} (${maskValue(value)})`);
    return true;
  }
  const result = spawnSync(
    'npx',
    [
      'wrangler',
      'secret',
      'put',
      name,
      '--env',
      wranglerEnv,
      '--config',
      'apps/api/wrangler.toml',
    ],
    {
      cwd: fromRoot(),
      input: value,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: true,
    },
  );
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || '').trim();
    console.error(`  FAIL ${name} → ${wranglerEnv}${err ? `: ${err}` : ''}`);
    return false;
  }
  console.log(`  ok ${name} → ${wranglerEnv}`);
  return true;
}

const args = process.argv.slice(2).filter((a) => a !== '--' && !a.startsWith('-'));
const dryRun = args.includes('preview') || args.includes('dry-run');
const envArg = args.find((a) => a in ENV_ALIASES);

if (!envArg) {
  usage(1);
}

const target = ENV_ALIASES[envArg];
const envs = target === 'all' ? ['staging', 'production'] : [target];

const varsPath = resolveDevVarsPath();
if (!varsPath) {
  console.error('secrets:sync — no .dev.vars found (tried apps/api/.dev.vars and .dev.vars)');
  process.exit(1);
}

const keys = parseEnvKeys(readFileSync(varsPath, 'utf8'));
const toSync = SECRET_KEYS.filter((name) => hasEnvValue(keys, name));
const skippedEmpty = SECRET_KEYS.filter((name) => !hasEnvValue(keys, name));

console.log(`secrets:sync — source ${relative(root, varsPath)}`);
console.log(`secrets:sync — targets: ${envs.join(', ')}${dryRun ? ' (dry-run)' : ''}`);

if (toSync.length === 0) {
  console.error('secrets:sync — no non-empty secret keys to sync.');
  if (skippedEmpty.length) console.error(`  empty/missing: ${skippedEmpty.join(', ')}`);
  process.exit(1);
}

console.log(`secrets:sync — uploading: ${toSync.join(', ')}`);
if (skippedEmpty.length) {
  console.log(`secrets:sync — skipping empty: ${skippedEmpty.join(', ')}`);
}

let failed = 0;
for (const wranglerEnv of envs) {
  console.log(`\n→ ${wranglerEnv}`);
  for (const name of toSync) {
    const value = unquote(keys.get(name));
    if (!putSecret(name, value, wranglerEnv, dryRun)) failed += 1;
  }
}

console.log('');
if (failed > 0) {
  console.error(`secrets:sync — finished with ${failed} failure(s)`);
  process.exit(1);
}
console.log('secrets:sync — done');
