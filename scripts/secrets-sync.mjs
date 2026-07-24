#!/usr/bin/env node
/**
 * Push allowlisted secrets from root `.dev.vars.<env>` → Cloudflare Worker secrets.
 *
 * Usage:
 *   npm run secrets:sync -- staging
 *   npm run secrets:sync -- production
 *   npm run secrets:sync -- all
 *   npm run secrets:sync:staging
 *   npm run secrets:sync:prod
 *   npm run secrets:sync:all
 *   npm run secrets:sync -- staging --preview
 *   npm run secrets:check -- production
 *   npm run secrets:list -- staging
 *
 * Sources:
 *   staging    → .dev.vars.staging
 *   production → .dev.vars.production
 *
 * Uses `wrangler secret bulk` (JSON) so all keys upload in one request.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fromRoot, root } from './lib/paths.mjs';
import { hasEnvValue, parseEnvKeys } from './lib/env-merge.mjs';
import { maskValue } from './lib/keys.mjs';
import { mirrorDevVarsToApi, resolveDevVarsPath } from './lib/env-files.mjs';
import {
  WORKER_SECRET_KEYS,
  WORKER_SECRET_REQUIRED,
  WRANGLER_CONFIG,
  unquoteEnvValue,
} from './lib/worker-secrets.mjs';

const ENV_ALIASES = {
  staging: 'staging',
  production: 'production',
  prod: 'production',
  all: 'all',
};

function usage(code = 1) {
  console.error(`secrets:sync — push .dev.vars secrets to Cloudflare Workers

Usage:
  node scripts/secrets-sync.mjs <staging|production|all|prod> [--preview|--dry-run] [--check] [--list]
                               [--only KEY,KEY] [--no-mirror]

Commands (via flags or npm scripts):
  (default)   Upload non-empty allowlisted secrets via wrangler secret bulk
  --check     Report present / missing / empty (no upload)
  --list      List secret names already on the Worker (no upload)
  --preview   Show what would upload (alias: --dry-run)
  --only      Upload a subset of the allowlist (e.g. after keys:rotate)

Sources:
  staging    → .dev.vars.staging
  production → .dev.vars.production

Allowlist: ${WORKER_SECRET_KEYS.join(', ')}
Required (check): ${WORKER_SECRET_REQUIRED.join(', ')}
`);
  process.exit(code);
}

function wrangler(args, opts = {}) {
  return spawnSync('npx', ['wrangler', ...args], {
    cwd: fromRoot(),
    encoding: 'utf8',
    stdio: opts.stdio ?? ['ignore', 'pipe', 'pipe'],
    shell: true,
    env: process.env,
  });
}

function listRemoteSecrets(wranglerEnv) {
  const result = wrangler(['secret', 'list', '--env', wranglerEnv, '--config', WRANGLER_CONFIG]);
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || '').trim();
    console.error(`  FAIL secret list → ${wranglerEnv}${err ? `: ${err}` : ''}`);
    return null;
  }
  const out = (result.stdout || '').trim();
  try {
    const parsed = JSON.parse(out);
    if (Array.isArray(parsed)) {
      return parsed.map((row) => (typeof row === 'string' ? row : row.name)).filter(Boolean);
    }
  } catch {
    /* fall through — print raw */
  }
  return out;
}

function bulkPutSecrets(payload, wranglerEnv, dryRun) {
  const names = Object.keys(payload);
  if (dryRun) {
    for (const name of names) {
      console.log(`  [dry-run] ${name} → ${wranglerEnv} (${maskValue(payload[name])})`);
    }
    return true;
  }

  const dir = mkdtempSync(join(tmpdir(), 'encore-secrets-'));
  const file = join(dir, 'secrets.json');
  try {
    writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    const result = wrangler(
      ['secret', 'bulk', file, '--env', wranglerEnv, '--config', WRANGLER_CONFIG],
      { stdio: ['ignore', 'inherit', 'inherit'] },
    );
    if (result.status !== 0) {
      console.error(`  FAIL secret bulk → ${wranglerEnv}`);
      return false;
    }
    console.log(`  ok bulk (${names.length}) → ${wranglerEnv}: ${names.join(', ')}`);
    return true;
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

const rawArgs = process.argv.slice(2).filter((a) => a !== '--');
/** @type {string | null} */
let onlyOpt = null;
const filteredArgs = [];
for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a.startsWith('--only=')) {
    onlyOpt = a.slice('--only='.length);
    continue;
  }
  if (a === '--only') {
    onlyOpt = rawArgs[++i] ?? '';
    continue;
  }
  filteredArgs.push(a);
}

const flags = new Set(filteredArgs.filter((a) => a.startsWith('-')));
const positionals = filteredArgs.filter((a) => !a.startsWith('-'));

const dryRun = flags.has('--preview') || flags.has('--dry-run') || positionals.includes('preview');
const checkOnly = flags.has('--check') || positionals.includes('check');
const listOnly = flags.has('--list') || positionals.includes('list');
const noMirror = flags.has('--no-mirror');
const wantHelp = flags.has('--help') || flags.has('-h');

if (wantHelp) usage(0);

const envArg = positionals.find((a) => a in ENV_ALIASES);
if (!envArg) usage(1);

/** @type {string[] | null} */
let onlyKeys = null;
if (onlyOpt != null) {
  onlyKeys = onlyOpt
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = onlyKeys.filter((k) => !WORKER_SECRET_KEYS.includes(k));
  if (unknown.length) {
    console.error(`secrets:sync — --only unknown key(s): ${unknown.join(', ')}`);
    console.error(`  Allowlist: ${WORKER_SECRET_KEYS.join(', ')}`);
    process.exit(1);
  }
}

const target = ENV_ALIASES[envArg];
const envs = target === 'all' ? ['staging', 'production'] : [target];

if (!noMirror && !listOnly) {
  const mirrored = mirrorDevVarsToApi();
  if (mirrored.length) {
    console.log(
      `secrets:sync — mirrored apps/api/.dev.vars*: ${mirrored.map((e) => (e === 'local' ? 'local' : e)).join(', ')}`,
    );
  }
}

let failed = 0;

for (const wranglerEnv of envs) {
  console.log(`\n→ ${wranglerEnv}${dryRun || checkOnly ? ' [check/preview]' : ''}`);

  if (listOnly) {
    const listed = listRemoteSecrets(wranglerEnv);
    if (listed == null) {
      failed += 1;
      continue;
    }
    if (Array.isArray(listed)) {
      if (listed.length === 0) console.log('  (no secrets)');
      else listed.forEach((name) => console.log(`  ${name}`));
    } else {
      console.log(listed);
    }
    continue;
  }

  const varsPath = resolveDevVarsPath(wranglerEnv);
  if (!varsPath) {
    console.error(`  missing .dev.vars.${wranglerEnv} (run npm run setup:dev-vars:merge)`);
    failed += 1;
    continue;
  }

  const keys = parseEnvKeys(readFileSync(varsPath, 'utf8'));
  const scope = onlyKeys ?? WORKER_SECRET_KEYS;
  const present = scope.filter((name) => hasEnvValue(keys, name));
  const empty = scope.filter((name) => !hasEnvValue(keys, name));
  const missingRequired = onlyKeys
    ? []
    : WORKER_SECRET_REQUIRED.filter((name) => !hasEnvValue(keys, name));

  console.log(`  source ${relative(root, varsPath)}`);
  if (onlyKeys) console.log(`  only: ${onlyKeys.join(', ')}`);
  console.log(`  ready: ${present.length ? present.join(', ') : '(none)'}`);
  if (empty.length) console.log(`  empty/skip: ${empty.join(', ')}`);
  if (missingRequired.length) {
    console.error(`  missing required: ${missingRequired.join(', ')}`);
    failed += 1;
  }

  if (checkOnly || dryRun) {
    if (checkOnly) continue;
  }

  if (present.length === 0) {
    console.error('  no non-empty secrets to sync');
    failed += 1;
    continue;
  }

  /** @type {Record<string, string>} */
  const payload = {};
  for (const name of present) {
    payload[name] = unquoteEnvValue(keys.get(name));
  }

  if (!bulkPutSecrets(payload, wranglerEnv, dryRun)) failed += 1;
}

console.log('');
if (failed > 0) {
  console.error(`secrets:sync — finished with ${failed} issue(s)`);
  process.exit(1);
}
console.log(
  checkOnly
    ? 'secrets:sync — check ok'
    : listOnly
      ? 'secrets:sync — list done'
      : dryRun
        ? 'secrets:sync — preview ok (no upload)'
        : 'secrets:sync — done',
);
