#!/usr/bin/env node
/**
 * Dry-run / apply analytics retention cleanup against ENCORE_ENV DB.
 *
 *   ENCORE_ENV=local node scripts/analytics-cleanup.mjs --days=3650 --dry-run
 *   ENCORE_ENV=staging node scripts/analytics-cleanup.mjs --days=3650 --apply
 */
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';

const daysArg = process.argv.find((a) => a.startsWith('--days='));
const days = Number(daysArg?.split('=')[1] ?? 3650);
const apply = process.argv.includes('--apply');
const envArg = process.argv.find(
  (a) =>
    !a.startsWith('-') &&
    !a.includes('analytics-cleanup') &&
    ['local', 'staging', 'production', 'prod', 'dev'].includes(a),
);

const encoreEnv = normalizeEnvName(envArg ?? process.env.ENCORE_ENV ?? 'local');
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
  console.error('DATABASE_URL missing');
  process.exit(1);
}

const sql = postgres(url, { max: 1, ssl: 'require' });
try {
  const interval = `${days} days`;
  const [counts] = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM analytics_events WHERE ts < now() - ${interval}::interval) AS events,
      (SELECT COUNT(*)::int FROM analytics_play_paths WHERE updated_at < now() - ${interval}::interval) AS paths
  `;
  console.log(`[analytics:cleanup] env=${encoreEnv} days=${days}`, counts);
  if (!apply) {
    console.log('[analytics:cleanup] dry-run only — pass --apply to delete');
    process.exit(0);
  }
  await sql`DELETE FROM analytics_play_paths WHERE updated_at < now() - ${interval}::interval`;
  await sql`DELETE FROM analytics_events WHERE ts < now() - ${interval}::interval`;
  console.log('[analytics:cleanup] deleted');
} finally {
  await sql.end({ timeout: 5 });
}
