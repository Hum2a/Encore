#!/usr/bin/env node
/**
 * Generate new internal/signing secrets and write them into env files.
 * Optionally push rotated secrets to Cloudflare Workers.
 *
 * Usage:
 *   npm run keys:rotate
 *   npm run keys:rotate -- --env staging
 *   npm run keys:rotate -- --env production --sync
 *   npm run keys:rotate -- --env all --only CRON_SECRET,ANALYTICS_IP_SALT
 *   npm run keys:rotate -- --env staging --preview
 *   npm run keys:rotate -- --group internal
 *   npm run keys:rotate -- --group signing --yes
 *
 * Groups:
 *   signing  — SESSION_SECRET (invalidates sessions)
 *   internal — CRON_SECRET, ANALYTICS_IP_SALT
 *   all      — both (default)
 *
 * Never touches BETTER_AUTH_SECRET or other third-party credentials.
 */
import { execSync } from 'node:child_process';
import { relative } from 'node:path';
import { fromRoot, root } from './lib/paths.mjs';
import {
  KEY_DEFINITIONS,
  KEY_NAMES,
  maskValue,
  resolveKeyDefinitions,
  rotateKeysInFiles,
} from './lib/keys.mjs';
import {
  ENCORE_ENVS,
  envFilePath,
  mirrorDevVarsToApi,
  normalizeEnvName,
} from './lib/env-files.mjs';

function usage(code = 1) {
  console.error(`keys:rotate — regenerate Encore-owned secrets in .env* / .dev.vars* (+ optional Worker sync)

Never touches third-party credentials (BETTER_AUTH_SECRET, DATABASE_URL, RESEND_*, TURNSTILE_*, GOOGLE_*).

Usage:
  node scripts/keys-rotate.mjs [--env local|staging|production|all] [--group all|signing|internal]
                               [--only KEY,KEY] [--sync] [--yes] [--preview]

Defaults: --env all --group all

Rotatable: ${KEY_NAMES.join(', ')}

Examples:
  npm run keys:rotate:internal
  npm run keys:rotate:staging -- sync
  npm run keys:rotate:prod -- sync
`);
  process.exit(code);
}

const ENV_WORDS = new Set(['local', 'staging', 'production', 'prod', 'all']);
const GROUP_WORDS = new Set(['signing', 'internal', 'all']);

function parseArgs(argv) {
  const flags = new Set();
  /** @type {Record<string, string>} */
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--' || a === '') continue;
    if (a === '--help' || a === '-h') flags.add('help');
    else if (a === '--sync' || a === 'sync') flags.add('sync');
    else if (a === '--yes' || a === '-y' || a === 'yes') flags.add('yes');
    else if (a === '--preview' || a === '--dry-run' || a === 'preview' || a === 'dry-run') {
      flags.add('preview');
    } else if (a.startsWith('--env=')) opts.env = a.slice('--env='.length);
    else if (a === '--env') opts.env = argv[++i];
    else if (a.startsWith('--group=')) opts.group = a.slice('--group='.length);
    else if (a === '--group') opts.group = argv[++i];
    else if (a.startsWith('--only=')) opts.only = a.slice('--only='.length);
    else if (a === '--only') opts.only = argv[++i];
    else if (ENV_WORDS.has(a) && !opts.env) opts.env = a;
    else if (GROUP_WORDS.has(a) && !opts.group) opts.group = a;
    else if (a.includes(',') && !opts.only) opts.only = a;
    else {
      console.error(`keys:rotate — unknown argument: ${a}`);
      usage(1);
    }
  }
  return { flags, opts };
}

const { flags, opts } = parseArgs(process.argv.slice(2));
if (flags.has('help')) usage(0);

const envOpt = opts.env ?? 'all';
const envs =
  envOpt === 'all'
    ? [...ENCORE_ENVS]
    : [normalizeEnvName(envOpt === 'prod' ? 'production' : envOpt)];

let definitions;
try {
  if (opts.only) {
    const names = opts.only
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    definitions = resolveKeyDefinitions(names);
  } else {
    const group = opts.group ?? 'all';
    if (group === 'all') definitions = resolveKeyDefinitions();
    else if (group === 'signing' || group === 'internal') {
      definitions = KEY_DEFINITIONS.filter((d) => d.group === group);
    } else {
      console.error(`keys:rotate — unknown group "${group}". Use: all | signing | internal`);
      process.exit(1);
    }
  }
} catch (err) {
  console.error(`keys:rotate — ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

if (definitions.length === 0) {
  console.error('keys:rotate — no keys selected');
  process.exit(1);
}

const dryRun = flags.has('preview');
const syncWorkers = flags.has('sync');
const sessionBreaking = definitions.filter((d) => d.invalidatesSessions);

if (sessionBreaking.length && !dryRun) {
  console.warn(
    `keys:rotate — WARNING: rotating ${sessionBreaking.map((d) => d.name).join(', ')} invalidates existing sessions/cookies.`,
  );
}

/** @type {string[]} */
let targetEnvs = [...envs];
if (targetEnvs.includes('production') && !dryRun && !flags.has('yes')) {
  if (targetEnvs.length === 1) {
    console.error(
      'keys:rotate — refusing to rotate production without --yes (sessions / Worker secrets will change).',
    );
    console.error('            Re-run with: npm run keys:rotate:prod -- sync');
    process.exit(1);
  }
  console.warn(
    'keys:rotate — skipping production (pass --yes or use keys:rotate:prod). Continuing with other envs.',
  );
  targetEnvs = targetEnvs.filter((e) => e !== 'production');
}

console.log(
  `keys:rotate — ${dryRun ? 'preview' : 'rotating'} ${definitions.map((d) => d.name).join(', ')}`,
);
console.log(`  envs: ${targetEnvs.join(', ')}${syncWorkers ? ' (+ Worker sync)' : ''}\n`);

/** @type {string[]} */
const syncTargets = [];

for (const env of targetEnvs) {
  const paths = [envFilePath('env', env), envFilePath('dev.vars', env)];
  // Fresh values per environment (do not share staging ↔ production).
  const { values, changes } = rotateKeysInFiles({
    filePaths: paths,
    definitions,
    dryRun,
  });

  console.log(`── ${env} ──`);
  for (const def of definitions) {
    console.log(`  ${def.name} → ${maskValue(values[def.name])}`);
  }
  for (const c of changes) {
    console.log(`    ${relative(root, c.path)}: ${c.action}`);
  }
  console.log('');

  if (!dryRun && (env === 'staging' || env === 'production')) syncTargets.push(env);
}

if (!dryRun) {
  const mirrored = mirrorDevVarsToApi();
  console.log(
    `keys:rotate — mirrored apps/api/.dev.vars*: ${mirrored.length ? mirrored.join(', ') : '(none)'}`,
  );
}

if (syncWorkers) {
  if (dryRun) {
    console.log('keys:rotate — skip Worker sync in preview mode');
  } else {
    const targets = syncTargets.length ? syncTargets : [];
    if (targets.length === 0) {
      console.log('keys:rotate — --sync ignored for local-only (no Worker env selected)');
    }
    const only = definitions.map((d) => d.name).join(',');
    for (const env of targets) {
      console.log(`\nkeys:rotate — secrets:sync ${env} (only ${only})…`);
      execSync(`node scripts/secrets-sync.mjs ${env} --only ${only}`, {
        stdio: 'inherit',
        cwd: fromRoot(),
      });
    }
  }
}

console.log(
  dryRun
    ? '\nkeys:rotate — preview ok (no files written)'
    : '\nkeys:rotate — done. Run secrets:sync for staging/prod if you skipped --sync.',
);
