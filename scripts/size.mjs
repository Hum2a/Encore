#!/usr/bin/env node
import { existsSync, statSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'apps/web/dist');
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
// challenges, carried by both the module chunk and the generate worker).
// Per-challenge lazy content is the next step if this grows again.
const SUMMIT_RAW = 480_000;
const SUMMIT_GZIP = 130_000;
const SUMMIT_FILE = /^summit-(board|content|archive|credits|ui)-.*\.(js|css)$/;
const summitFiles = [];

function dirSize(dir) {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIR_NAMES.has(entry.name)) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else if (/^battle-engine-.*\.js$/.test(entry.name)) engineFiles.push(p);
    else if (SUMMIT_FILE.test(entry.name)) summitFiles.push(p);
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
const failed =
  kb > BUDGET_KB ||
  raw > ENGINE_RAW ||
  gzip > ENGINE_GZIP ||
  summitRaw > SUMMIT_RAW ||
  summitGzip > SUMMIT_GZIP;
if (failed) console.error('[size] bundle budget exceeded');
process.exit(failed ? 1 : 0);
