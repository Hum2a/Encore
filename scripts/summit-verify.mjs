#!/usr/bin/env node
/**
 * Summit server verification (D10), ops runner: re-simulate ranked official
 * battles from closed days with the pinned engine in Node and store each
 * verdict on `battle_results` (verify_status / verify_note / verified_at).
 * Mismatches appear in the admin moderation list; nothing is hidden.
 * Same checks as the opt-in Worker cron (apps/api services/summit-verify.ts),
 * but it runs anywhere, so it needs no paid Workers plan.
 *
 *   ENCORE_ENV=staging npm run summit:verify -- --date 2026-11-02
 *   npm run summit:verify -- --limit 100            newest closed days first
 *   npm run summit:verify -- --date 2026-11-02 --dry-run
 */
import { existsSync, readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import postgres from 'postgres';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { verifyStoredBattle } from '@encore/game-summit';
import { normalizeEnvName, resolveDotEnvPath } from './lib/env-files.mjs';

const args = process.argv.slice(2);
const value = (name) => {
  const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (i === -1) return undefined;
  return args[i].includes('=') ? args[i].split('=')[1] : args[i + 1];
};
const date = value('date');
const limit = Math.min(Math.max(Number(value('limit') ?? 50) || 50, 1), 1000);
const dryRun = args.includes('--dry-run');
if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('--date must be YYYY-MM-DD');
  process.exit(2);
}

const encoreEnv = normalizeEnvName(process.env.ENCORE_ENV ?? 'local');
const envPath = resolveDotEnvPath(encoreEnv);
if (envPath && existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!(key in process.env)) process.env[key] = trimmed.slice(eq + 1);
  }
}
const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL missing (set ENCORE_ENV or DATABASE_URL)');
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const sql = postgres(url, { max: 1, ssl: encoreEnv === 'local' ? false : 'require' });
const engine = (setup) => new BattleRuntime(setup);
const counts = { checked: 0, ok: 0, mismatch: 0, error: 0 };
const times = [];
try {
  const rows = await sql`
    SELECT r.play_id, r.game_id, r.journal, r.outcome, r.mons_left, r.hp_permille, r.turns,
           r.red_kos, r.date::text AS date
    FROM battle_results r
    JOIN leaderboard_battle_daily d ON d.play_id = r.play_id
    WHERE r.verify_status IS NULL AND r.mode = 'daily' AND r.date < ${today}::date
      AND (${date ?? null}::date IS NULL OR r.date = ${date ?? null}::date)
    ORDER BY r.date DESC, d.score DESC, d.turns ASC
    LIMIT ${limit}
  `;
  for (const row of rows) {
    const started = performance.now();
    const verdict = verifyStoredBattle(row, engine);
    times.push(performance.now() - started);
    counts.checked++;
    counts[verdict.status]++;
    if (verdict.status !== 'ok') {
      console.log(
        `[summit:verify] ${verdict.status} ${row.game_id} ${row.date} ${row.play_id}: ${verdict.note}`,
      );
    }
    if (!dryRun) {
      await sql`
        UPDATE battle_results
        SET verify_status = ${verdict.status}, verify_note = ${verdict.note}, verified_at = now()
        WHERE play_id = ${row.play_id}
      `;
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
console.log(
  `[summit:verify] env=${encoreEnv}${dryRun ? ' (dry run)' : ''} ${JSON.stringify(counts)}; ` +
    `mean ${mean.toFixed(0)} ms per battle`,
);
