#!/usr/bin/env node
/**
 * Clear Encore Postgres data (schema + migrations kept).
 *
 * Modes:
 *   test | seed  — remove db:seed demo players (@seed.encore.local) + stub seed daily_index
 *   all          — truncate every public app table (fresh empty DB)
 *
 * Usage:
 *   npm run db:clear:test
 *   npm run db:clear:all
 *   npm run db:clear:all -- yes
 *   ENCORE_ENV=staging npm run db:clear:test -- yes
 *   npm run db:reset              # clear:all + migrate (+ optional seed)
 *   npm run db:reset -- seed
 *
 * Production: clear:all / reset are blocked. clear:test requires --yes on staging/prod.
 */
import { normalizeEnvName } from './lib/env-files.mjs';

/** App tables (order irrelevant — TRUNCATE … CASCADE). Never touch drizzle migrations. */
const APP_TABLES = [
  'analytics_alert_state',
  'analytics_bot_rejects',
  'analytics_daily_rollups',
  'analytics_play_paths',
  'analytics_events',
  'analytics_devices',
  'analytics_visitors',
  'admin_audit',
  'email_events',
  'contact_submissions',
  'contact_notify_emails',
  'friendships',
  'leaderboard_catalogue_stats',
  'leaderboard_catalogue',
  'leaderboard_daily',
  'leaderboard_streaks',
  'leaderboard_profiles',
  'plays',
  'streaks',
  'sessions',
  'daily_index',
  'puzzle_pool',
  'auth_login_attempts',
  'auth_verification',
  'auth_session',
  'auth_account',
  'two_factor',
  'passkey',
  'users',
];

function usage(code = 1) {
  console.error(`db:clear — wipe test seed data or all app rows

Usage:
  node scripts/db-clear.mjs <test|seed|all> [yes|preview]
  node scripts/db-reset.mjs [seed|yes|preview]

Modes:
  test | seed   Delete @seed.encore.local users (cascades LB/friends) + stub seed daily rows
  all           TRUNCATE all Encore app tables (keeps schema / __drizzle_migrations)

Safety:
  local         clear:test ok; clear:all requires yes
  staging       both require yes
  production    clear:test requires yes; clear:all / reset blocked
`);
  process.exit(code);
}

function parseArgs(argv) {
  const flags = new Set();
  let mode = null;
  for (const a of argv) {
    if (a === '--' || !a) continue;
    if (a === '--help' || a === '-h' || a === 'help') flags.add('help');
    else if (a === '--yes' || a === '-y' || a === 'yes') flags.add('yes');
    else if (a === '--preview' || a === '--dry-run' || a === 'preview' || a === 'dry-run') {
      flags.add('preview');
    } else if (a === 'test' || a === 'seed' || a === 'all') mode = a === 'seed' ? 'test' : a;
    else {
      console.error(`db:clear — unknown argument: ${a}`);
      usage(1);
    }
  }
  return { flags, mode };
}

const { flags, mode } = parseArgs(process.argv.slice(2));
if (flags.has('help') || !mode) usage(flags.has('help') ? 0 : 1);

const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');
const dryRun = flags.has('preview');
const confirmed = flags.has('yes');

if (mode === 'all' && encoreEnv === 'production') {
  console.error('db:clear — refusing clear:all / full wipe on production.');
  console.error('            Use a Neon branch or contact ops for a controlled restore.');
  process.exit(1);
}

if (mode === 'all' && !dryRun && !confirmed) {
  console.error(
    `db:clear — clear:all on ${encoreEnv} requires yes (destroys all rows). Re-run with: npm run db:clear:all -- yes`,
  );
  process.exit(1);
}

if (mode === 'test' && encoreEnv !== 'local' && !dryRun && !confirmed) {
  console.error(
    `db:clear — clear:test on ${encoreEnv} requires yes. Re-run with: ENCORE_ENV=${encoreEnv} npm run db:clear:test -- yes`,
  );
  process.exit(1);
}

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('db:clear — DATABASE_URL missing (load via db-with-env / .env)');
  process.exit(1);
}

console.log(
  `db:clear — mode=${mode} env=${encoreEnv}${dryRun ? ' [preview]' : ''} db=${maskDb(url)}`,
);

function maskDb(u) {
  try {
    const parsed = new URL(u);
    return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`;
  } catch {
    return '(DATABASE_URL)';
  }
}

async function clearTest(client) {
  const seedUsers = await client`
    SELECT id, email FROM users WHERE email ILIKE ${'%@seed.encore.local'}
  `;
  const ids = seedUsers.map((r) => r.id);

  console.log(`  seed users found: ${ids.length}`);
  for (const row of seedUsers) console.log(`    ${row.email} (${row.id})`);

  if (dryRun) {
    const stub = await client`
      SELECT count(*)::int AS n FROM daily_index WHERE game_id = 'stub'
    `;
    console.log(`  stub daily_index rows: ${stub[0]?.n ?? 0}`);
    return;
  }

  if (ids.length) {
    // Cascades cover leaderboard_* / friendships / auth_* / two_factor / passkey.
    const deleted = await client`
      DELETE FROM users WHERE email ILIKE ${'%@seed.encore.local'}
      RETURNING id
    `;
    console.log(`  deleted ${deleted.length} seed user(s) (+ cascaded LB / friends / auth)`);
  }

  // Seed also inserts stub daily_index; remove those only (keep real game dailies).
  const stubDel = await client`
    DELETE FROM daily_index WHERE game_id = 'stub'
    RETURNING game_id, date, difficulty
  `;
  console.log(`  deleted stub daily_index rows: ${stubDel.length}`);

  const verDel = await client`
    DELETE FROM auth_verification
    WHERE identifier ILIKE ${'%@seed.encore.local'}
    RETURNING id
  `;
  if (verDel.length) console.log(`  deleted auth_verification: ${verDel.length}`);
}

async function clearAll(client) {
  const existing = await client`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '__drizzle_migrations'
    ORDER BY tablename
  `;
  const names = existing.map((r) => r.tablename);
  const known = APP_TABLES.filter((t) => names.includes(t));
  const extra = names.filter((t) => !APP_TABLES.includes(t));

  console.log(`  truncating ${known.length} known table(s)`);
  if (extra.length) {
    console.log(`  also truncating ${extra.length} other public table(s): ${extra.join(', ')}`);
  }

  const targets = [...new Set([...known, ...extra])];
  if (targets.length === 0) {
    console.log('  nothing to truncate');
    return;
  }

  if (dryRun) {
    for (const t of targets) {
      const rows = await client.unsafe(`SELECT count(*)::int AS n FROM ${quoteIdent(t)}`);
      console.log(`    ${t}: ${rows[0]?.n ?? 0} rows`);
    }
    return;
  }

  // Single statement — CASCADE clears FK order issues.
  const list = targets.map(quoteIdent).join(', ');
  await client.unsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  console.log(`  truncated: ${targets.join(', ')}`);
}

function quoteIdent(name) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) {
    throw new Error(`Refusing unsafe table name: ${name}`);
  }
  return `"${name.replace(/"/g, '""')}"`;
}

async function main() {
  const postgres = (await import('postgres')).default;
  const client = postgres(url, { max: 1 });
  try {
    if (mode === 'test') await clearTest(client);
    else await clearAll(client);
  } finally {
    await client.end({ timeout: 5 });
  }
  console.log(
    dryRun
      ? 'db:clear — preview ok (no changes)'
      : mode === 'test'
        ? 'db:clear — test/seed data removed'
        : 'db:clear — all app data cleared (schema intact)',
  );
  if (!dryRun && mode === 'all') {
    console.log('  Next: npm run db:seed   (local demo)  or leave empty for a clean slate');
  }
}

main().catch((err) => {
  console.error('db:clear — failed:', err);
  process.exit(1);
});
