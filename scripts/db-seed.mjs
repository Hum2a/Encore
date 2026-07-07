#!/usr/bin/env node
/**
 * Seed reference data (stub daily index). Skips when DATABASE_URL unset.
 */
import { fromRoot } from './lib/paths.mjs';

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.log('[db:seed] skipped — no DATABASE_URL');
  process.exit(0);
}

async function seed() {
  const postgres = (await import('postgres')).default;
  const client = postgres(url, { max: 1 });

  const today = new Date().toISOString().slice(0, 10);
  await client`
    INSERT INTO daily_index (game_id, date, difficulty, seed)
    VALUES ('stub', ${today}, 'medium', ${`stub:daily:${today}:medium`})
    ON CONFLICT (game_id, date, difficulty) DO NOTHING
  `;

  await client.end();
  console.log('[db:seed] stub daily_index row ensured');
}

seed().catch((err) => {
  console.error('[db:seed] failed:', err);
  process.exit(1);
});
