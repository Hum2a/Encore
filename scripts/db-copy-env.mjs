#!/usr/bin/env node
/**
 * Copy Neon Postgres data from production → staging (destructive to staging).
 *
 * Requires local PostgreSQL client tools (`pg_dump`, `pg_restore`) on PATH.
 *
 * Usage:
 *   npm run db:copy:prod-to-staging -- preview
 *   npm run db:copy:prod-to-staging -- yes
 *   npm run db:copy:prod-to-staging -- yes --keep-dump
 *
 * Safety:
 *   - Never writes to production
 *   - Refuses when source/target URLs are the same host+db
 *   - Requires explicit `yes` (preview is read-only)
 *   - Re-applies RLS policies after restore
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';
import { fromRoot } from './lib/paths.mjs';

function usage(code = 1) {
  console.error(`db:copy — clone database rows from production into staging

Usage:
  npm run db:copy:prod-to-staging -- preview
  npm run db:copy:prod-to-staging -- yes
  npm run db:copy:prod-to-staging -- yes --keep-dump

Flags:
  preview | dry-run   Show source/target hosts + row counts; no writes
  yes                 Confirm wipe+restore of staging
  --keep-dump         Keep the custom-format dump file after success

Requires: pg_dump and pg_restore on PATH (PostgreSQL client tools).
Reads DATABASE_URL from .env.production (source) and .env.staging (target).
`);
  process.exit(code);
}

function parseArgs(argv) {
  const flags = new Set();
  for (const a of argv) {
    if (!a || a === '--') continue;
    if (a === '--help' || a === '-h' || a === 'help') flags.add('help');
    else if (a === '--yes' || a === '-y' || a === 'yes') flags.add('yes');
    else if (a === '--preview' || a === '--dry-run' || a === 'preview' || a === 'dry-run') {
      flags.add('preview');
    } else if (a === '--keep-dump' || a === 'keep-dump') flags.add('keep-dump');
    else {
      console.error(`db:copy — unknown argument: ${a}`);
      usage(1);
    }
  }
  return flags;
}

/**
 * @param {string} envName
 * @returns {Record<string, string>}
 */
function loadEnvFile(envName) {
  const env = normalizeEnvName(envName);
  const path = resolveDotEnvPath(env);
  if (!path || !existsSync(path)) {
    throw new Error(
      `Missing env file for ${env} (expected .env${env === 'local' ? '' : '.' + env})`,
    );
  }
  /** @type {Record<string, string>} */
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1);
  }
  return out;
}

/**
 * @param {string} url
 */
function parseDbUrl(url) {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parsed.port || '5432',
    database: (parsed.pathname || '/').replace(/^\//, '') || 'neondb',
    user: decodeURIComponent(parsed.username || ''),
    masked: `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`,
  };
}

/**
 * @param {string} bin
 */
function which(bin) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const r = spawnSync(cmd, [bin], { encoding: 'utf8', shell: process.platform === 'win32' });
  return r.status === 0;
}

/**
 * @param {string} bin
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} [env]
 */
function run(bin, args, env = process.env) {
  console.log(`  $ ${bin} ${args.map((a) => (a.includes('://') ? '<url>' : a)).join(' ')}`);
  const r = spawnSync(bin, args, {
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) {
    throw new Error(`${bin} exited with code ${r.status ?? 1}`);
  }
}

async function rowCounts(url) {
  const postgres = (await import('postgres')).default;
  const sql = postgres(url, { max: 1, ssl: 'require' });
  try {
    const rows = await sql`
      SELECT relname AS table_name, n_live_tup::bigint AS approx_rows
      FROM pg_stat_user_tables
      WHERE schemaname = 'public'
      ORDER BY n_live_tup DESC
      LIMIT 20
    `;
    return rows;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function applyRls(url) {
  const postgres = (await import('postgres')).default;
  const sql = postgres(url, { max: 1, ssl: 'require' });
  try {
    const policies = readFileSync(fromRoot('packages/db/sql/rls/policies.sql'), 'utf8');
    await sql.unsafe(policies);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

const flags = parseArgs(process.argv.slice(2));
if (flags.has('help')) usage(0);

const preview = flags.has('preview');
const confirmed = flags.has('yes');
if (!preview && !confirmed) {
  console.error('db:copy — refusing without preview or yes.');
  console.error('            Preview: npm run db:copy:prod-to-staging -- preview');
  console.error('            Run:     npm run db:copy:prod-to-staging -- yes');
  process.exit(1);
}

let sourceUrl;
let targetUrl;
try {
  sourceUrl = loadEnvFile('production').DATABASE_URL?.trim();
  targetUrl = loadEnvFile('staging').DATABASE_URL?.trim();
} catch (err) {
  console.error(`db:copy — ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

if (!sourceUrl) {
  console.error('db:copy — DATABASE_URL missing in .env.production');
  process.exit(1);
}
if (!targetUrl) {
  console.error('db:copy — DATABASE_URL missing in .env.staging');
  process.exit(1);
}

const source = parseDbUrl(sourceUrl);
const target = parseDbUrl(targetUrl);

if (
  source.masked === target.masked ||
  (source.host === target.host && source.database === target.database)
) {
  console.error('db:copy — source and target resolve to the same database. Aborting.');
  console.error(`            source ${source.masked}`);
  console.error(`            target ${target.masked}`);
  process.exit(1);
}

// Soft heuristic: staging URL must not look like the production hostname alone.
if (
  /encore\.casa/i.test(target.host) &&
  !/staging/i.test(target.host) &&
  !/ep-|neon\.tech/i.test(target.host)
) {
  console.error('db:copy — target host does not look like staging. Aborting.');
  console.error(`            target ${target.masked}`);
  process.exit(1);
}

console.log('db:copy — production → staging');
console.log(`  source (prod):    ${source.masked}`);
console.log(`  target (staging): ${target.masked}`);

if (preview) {
  try {
    console.log('  approx row counts (pg_stat_user_tables, top 20) — production:');
    for (const r of await rowCounts(sourceUrl)) {
      console.log(`    ${r.table_name}: ${r.approx_rows}`);
    }
    console.log('  approx row counts — staging (before overwrite):');
    for (const r of await rowCounts(targetUrl)) {
      console.log(`    ${r.table_name}: ${r.approx_rows}`);
    }
  } catch (err) {
    console.error('db:copy — preview counts failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
  console.log(
    'db:copy — preview only; re-run with yes to wipe staging and restore from production.',
  );
  process.exit(0);
}

if (!which('pg_dump') || !which('pg_restore')) {
  console.error('db:copy — pg_dump / pg_restore not found on PATH.');
  console.error('            Install PostgreSQL client tools, then retry.');
  console.error('            Windows: https://www.postgresql.org/download/windows/');
  console.error('            macOS:   brew install libpq && brew link --force libpq');
  process.exit(1);
}

const dumpDir = mkdtempSync(join(tmpdir(), 'encore-db-copy-'));
const dumpPath = join(dumpDir, 'prod.dump');

try {
  console.log('[1/3] Dumping production (custom format, no owner/acl)…');
  run('pg_dump', [
    sourceUrl,
    '--format=custom',
    '--no-owner',
    '--no-acl',
    '--verbose',
    `--file=${dumpPath}`,
  ]);
  const sizeMb = (statSync(dumpPath).size / (1024 * 1024)).toFixed(1);
  console.log(`  dump size: ${sizeMb} MiB → ${dumpPath}`);

  console.log('[2/3] Restoring into staging (clean + if-exists; replaces existing objects)…');
  run('pg_restore', [
    `--dbname=${targetUrl}`,
    '--clean',
    '--if-exists',
    '--no-owner',
    '--no-acl',
    '--verbose',
    dumpPath,
  ]);

  console.log('[3/3] Re-applying RLS policies on staging…');
  await applyRls(targetUrl);

  console.log('db:copy — done. Staging now mirrors production data.');
  console.log('          Auth passwords came with the dump; staging Worker secrets stay as-is.');
  console.log('          Prefer Access-gated staging — this copy includes real PII.');
} catch (err) {
  console.error('db:copy — failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  if (flags.has('keep-dump')) {
    console.log(`db:copy — kept dump at ${dumpPath}`);
  } else {
    try {
      rmSync(dumpDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}
