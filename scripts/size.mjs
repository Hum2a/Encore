#!/usr/bin/env node
import { existsSync, statSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Optional alternate build output, useful when checking an isolated production build.
const distDir = process.env.WEB_DIST_DIR ?? join(root, 'apps/web/dist');
/** JS/CSS/HTML asset budget - catalogues are separate static data. */
const BUDGET_KB = 2200;
const SKIP_DIR_NAMES = new Set(['catalogues', 'summit']);
const ENGINE_RAW = 2_600_000;
const ENGINE_GZIP = 600_000;
const engineFiles = [];
/**
 * Summit's lazy chunks (board UI and content) only load when playing Summit,
 * so like the engine (D9) they have their own budget instead of eating the
 * shared one every other game ships within.
 */
// Raised in S12 (v1.2 roster: six more trainers, a Little Cup pool and eleven
// challenges) and again in S13 (v2: Gen 1 and Gen 4 pools and texts, five
// more trainers, three challenges). Frozen content is about 183 KB minified
// and used to ship twice. Hashed JSON assets now load per challenge and are
// shared between the page and generate worker. Count every emitted asset
// here so splitting never evades the aggregate budget.
const SUMMIT_RAW = 680_000;
const SUMMIT_GZIP = 170_000;
const SUMMIT_FILE = /^summit-(board|content|data|archive|credits|ui)-.*\.(js|css|json)$/;
const summitFiles = [];
/** The v2 set builder's lazy legality chunk (only loads when building a custom set). */
const LEGALITY_RAW = 150_000;
const LEGALITY_GZIP = 45_000;
const LEGALITY_FILE = /^summit-legality-.*\.js$/;
const legalityFiles = [];
/** Staff set builder snapshots. Loaded one ruleset at a time from /admin/pokemon/builder. */
const ADMIN_LEGALITY_RAW = 4_000_000;
const ADMIN_LEGALITY_GZIP = 900_000;
const ADMIN_LEGALITY_FILE = /^summit-admin-legality-.*\.js$/;
const adminLegalityFiles = [];

function dirSize(dir) {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIR_NAMES.has(entry.name)) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else if (/^battle-engine-.*\.js$/.test(entry.name)) engineFiles.push(p);
    else if (SUMMIT_FILE.test(entry.name)) summitFiles.push(p);
    else if (LEGALITY_FILE.test(entry.name)) legalityFiles.push(p);
    else if (ADMIN_LEGALITY_FILE.test(entry.name)) adminLegalityFiles.push(p);
    else total += statSync(p).size;
  }
  return total;
}

if (!existsSync(distDir)) {
  console.log('[size] apps/web/dist not found - run npm run build first (skipping budget check).');
  process.exit(0);
}

const kb = Math.ceil(dirSize(distDir) / 1024);
console.log(
  `[size] main web bundle ${kb}KB / ${BUDGET_KB}KB (excl. catalogues, Summit sprites, Summit chunks and battle engine)`,
);
// Sum worker chunks: splitting must not be able to evade the separate budget.
const raw = engineFiles.reduce((sum, file) => sum + statSync(file).size, 0);
const gzip = engineFiles.reduce(
  (sum, file) => sum + gzipSync(readFileSync(file), { level: 9 }).length,
  0,
);
console.log(
  `[size] battle engine ${raw} / ${ENGINE_RAW} bytes raw; ${gzip} / ${ENGINE_GZIP} bytes gzip (${engineFiles.length} chunks)`,
);
const summitRaw = summitFiles.reduce((sum, file) => sum + statSync(file).size, 0);
const summitGzip = summitFiles.reduce(
  (sum, file) => sum + gzipSync(readFileSync(file), { level: 9 }).length,
  0,
);
console.log(
  `[size] summit chunks ${summitRaw} / ${SUMMIT_RAW} bytes raw; ${summitGzip} / ${SUMMIT_GZIP} bytes gzip (${summitFiles.length} files)`,
);
const legalityRaw = legalityFiles.reduce((sum, file) => sum + statSync(file).size, 0);
const legalityGzip = legalityFiles.reduce(
  (sum, file) => sum + gzipSync(readFileSync(file), { level: 9 }).length,
  0,
);
console.log(
  `[size] summit set builder ${legalityRaw} / ${LEGALITY_RAW} bytes raw; ${legalityGzip} / ${LEGALITY_GZIP} bytes gzip (${legalityFiles.length} files)`,
);
const adminLegalityRaw = adminLegalityFiles.reduce((sum, file) => sum + statSync(file).size, 0);
const adminLegalityGzip = adminLegalityFiles.reduce(
  (sum, file) => sum + gzipSync(readFileSync(file), { level: 9 }).length,
  0,
);
console.log(
  `[size] summit admin dex ${adminLegalityRaw} / ${ADMIN_LEGALITY_RAW} bytes raw; ${adminLegalityGzip} / ${ADMIN_LEGALITY_GZIP} bytes gzip (${adminLegalityFiles.length} files)`,
);
const failed =
  kb > BUDGET_KB ||
  legalityRaw > LEGALITY_RAW ||
  legalityGzip > LEGALITY_GZIP ||
  adminLegalityRaw > ADMIN_LEGALITY_RAW ||
  adminLegalityGzip > ADMIN_LEGALITY_GZIP ||
  raw > ENGINE_RAW ||
  gzip > ENGINE_GZIP ||
  summitRaw > SUMMIT_RAW ||
  summitGzip > SUMMIT_GZIP;
if (failed) console.error('[size] bundle budget exceeded');
process.exit(failed ? 1 : 0);
