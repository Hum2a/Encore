#!/usr/bin/env node
import { existsSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'apps/web/dist');
/** JS/CSS/HTML asset budget — catalogues are separate static data. */
const BUDGET_KB = 1500;
const SKIP_DIR_NAMES = new Set(['catalogues']);

function dirSize(dir) {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIR_NAMES.has(entry.name)) continue;
    const p = join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : statSync(p).size;
  }
  return total;
}

if (!existsSync(distDir)) {
  console.log('[size] apps/web/dist not found — run npm run build first (skipping budget check).');
  process.exit(0);
}

const kb = Math.ceil(dirSize(distDir) / 1024);
if (kb > BUDGET_KB) {
  console.error(`[size] web bundle ${kb}KB exceeds ${BUDGET_KB}KB budget`);
  process.exit(1);
}

console.log(`[size] web bundle ${kb}KB — within ${BUDGET_KB}KB budget (excl. catalogues/)`);
process.exit(0);
