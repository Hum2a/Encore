#!/usr/bin/env node
/**
 * Apply Drizzle migrations + RLS policies to DATABASE_URL (or in-memory PGlite when unset).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

async function migrateNeon(url) {
  const postgres = (await import('postgres')).default;
  const { drizzle } = await import('drizzle-orm/postgres-js');
  const { migrate } = await import('drizzle-orm/postgres-js/migrator');

  const client = postgres(url, { max: 1 });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: fromRoot('packages/db/migrations') });
  await applyRls(client);
  await client.end();
}

async function applyRls(client) {
  const sql = readFileSync(fromRoot('packages/db/sql/rls/policies.sql'), 'utf8');
  await client.unsafe(sql);
}

async function migratePglite() {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');

  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: fromRoot('packages/db/migrations') });
  const sql = readFileSync(fromRoot('packages/db/sql/rls/policies.sql'), 'utf8');
  await client.exec(sql);
  await client.close();
  console.log('[db:migrate] applied to in-memory PGlite (no DATABASE_URL)');
}

const url = process.env.DATABASE_URL?.trim();
try {
  if (url) {
    console.log('[db:migrate] applying to DATABASE_URL…');
    await migrateNeon(url);
    console.log('[db:migrate] done');
  } else {
    await migratePglite();
  }
} catch (err) {
  console.error('[db:migrate] failed:', err);
  process.exit(1);
}
