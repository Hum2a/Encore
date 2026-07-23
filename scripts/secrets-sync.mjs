#!/usr/bin/env node
/**
 * Push local Worker secrets from .dev.vars.<env> → Cloudflare.
 *
 * Usage:
 *   npm run secrets:sync -- staging
 *   npm run secrets:sync -- production
 *   npm run secrets:sync -- all
 *   npm run secrets:sync -- staging preview
 *
 * Each Cloudflare env reads its matching root file:
 *   staging    → .dev.vars.staging
 *   production → .dev.vars.production
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fromRoot, root } from './lib/paths.mjs';
import { hasEnvValue, parseEnvKeys } from './lib/env-merge.mjs';
import { maskValue } from './lib/keys.mjs';
import { resolveDevVarsPath } from './lib/env-files.mjs';

const SECRET_KEYS = [
  'SESSION_SECRET',
  'BETTER_AUTH_SECRET',
  'DATABASE_URL',
  'RESEND_API_KEY',
  'CRON_SECRET',
  'TURNSTILE_SECRET_KEY',
  'GOOGLE_CLIENT_SECRET',
  'ANALYTICS_IP_SALT',
];

const ENV_ALIASES = {
  staging: 'staging',
  production: 'production',
  prod: 'production',
  all: 'all',
};

function usage(code = 1) {
  console.error(`secrets:sync — push per-env .dev.vars secrets to Cloudflare Workers

Usage:
  node scripts/secrets-sync.mjs <staging|production|all> [preview]

Sources:
  staging    → .dev.vars.staging
  production → .dev.vars.production

Syncs: ${SECRET_KEYS.join(', ')}
`);
  process.exit(code);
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

let failed = 0;
for (const wranglerEnv of envs) {
  const varsPath = resolveDevVarsPath(wranglerEnv);
  if (!varsPath) {
    console.error(
      `secrets:sync — missing .dev.vars.${wranglerEnv} (run npm run setup:dev-vars:merge)`,
    );
    failed += 1;
    continue;
  }

  const keys = parseEnvKeys(readFileSync(varsPath, 'utf8'));
  const toSync = SECRET_KEYS.filter((name) => hasEnvValue(keys, name));
  const skippedEmpty = SECRET_KEYS.filter((name) => !hasEnvValue(keys, name));

  console.log(`\n→ ${wranglerEnv}  (source ${relative(root, varsPath)})${dryRun ? ' [preview]' : ''}`);
  if (toSync.length === 0) {
    console.error(`  no non-empty secrets to sync`);
    if (skippedEmpty.length) console.error(`  empty/missing: ${skippedEmpty.join(', ')}`);
    failed += 1;
    continue;
  }
  console.log(`  uploading: ${toSync.join(', ')}`);
  if (skippedEmpty.length) console.log(`  skipping empty: ${skippedEmpty.join(', ')}`);

  for (const name of toSync) {
    if (!putSecret(name, unquote(keys.get(name)), wranglerEnv, dryRun)) failed += 1;
  }
}

console.log('');
if (failed > 0) {
  console.error(`secrets:sync — finished with ${failed} failure(s)`);
  process.exit(1);
}
console.log('secrets:sync — done');
