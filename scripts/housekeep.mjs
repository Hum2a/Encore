#!/usr/bin/env node
/**
 * Report or delete local build output and tool caches.
 * Never touches .env, .dev.vars, keys, committed source, or node_modules itself.
 */
import { readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

export const GROUPS = ['builds', 'caches', 'tests'];

const BUILD_DIRS = new Set(['dist', '.wrangler', '.output']);
const CACHE_DIRS = new Set(['.turbo']);
const TEST_DIRS = new Set([
  'coverage',
  'reports',
  'test-results',
  'playwright-report',
  'blob-report',
]);
const NODE_MODULE_CACHES = ['.vite', '.vitest', '.cache'];

function toPosix(path) {
  return path.replaceAll('\\', '/');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length && value >= 1024; i++) {
    value /= 1024;
    unit = units[i];
  }
  return `${value.toFixed(1)} ${unit}`;
}

function dirSize(path) {
  let total = 0;
  let entries;
  try {
    entries = readdirSync(path, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const child = join(path, entry.name);
    try {
      if (entry.isDirectory()) total += dirSize(child);
      else total += statSync(child).size;
    } catch {
      // Skip files that disappear mid-walk.
    }
  }
  return total;
}

function entrySize(path, isDirectory) {
  try {
    if (isDirectory) return dirSize(path);
    return statSync(path).size;
  } catch {
    return 0;
  }
}

/**
 * @param {string} root
 * @returns {{ group: string, rel: string, abs: string, bytes: number }[]}
 */
export function collectTargets(root) {
  /** @type {{ group: string, rel: string, abs: string, bytes: number }[]} */
  const found = [];

  function add(group, abs, isDirectory) {
    const rel = toPosix(relative(root, abs)) || '.';
    found.push({ group, rel, abs, bytes: entrySize(abs, isDirectory) });
  }

  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const abs = join(dir, entry.name);
      const name = entry.name;

      if (name === 'node_modules' && entry.isDirectory()) {
        for (const cache of NODE_MODULE_CACHES) {
          const cachePath = join(abs, cache);
          try {
            if (statSync(cachePath).isDirectory()) add('caches', cachePath, true);
          } catch {
            // Cache dir is absent.
          }
        }
        continue;
      }

      if (name === '.git') continue;

      if (entry.isDirectory()) {
        if (BUILD_DIRS.has(name)) {
          add('builds', abs, true);
          continue;
        }
        if (CACHE_DIRS.has(name)) {
          add('caches', abs, true);
          continue;
        }
        if (TEST_DIRS.has(name)) {
          add('tests', abs, true);
          continue;
        }
        if (name === 'playwright') {
          const cachePath = join(abs, '.cache');
          try {
            if (statSync(cachePath).isDirectory()) add('tests', cachePath, true);
          } catch {
            // No Playwright browser cache.
          }
        }
        walk(abs);
        continue;
      }

      if (name.endsWith('.tsbuildinfo')) add('builds', abs, false);
      else if (name === '.eslintcache') add('caches', abs, false);
      else if (dir === root && name.endsWith('.log')) add('tests', abs, false);
    }
  }

  walk(root);

  const verifyEngine = join(root, 'apps', 'api', 'src', 'summit-verify-engine.mjs');
  try {
    if (statSync(verifyEngine).isFile()) add('builds', verifyEngine, false);
  } catch {
    // Generated verify bundle is absent.
  }

  found.sort((a, b) => a.group.localeCompare(b.group) || a.rel.localeCompare(b.rel));
  return found;
}

/**
 * @param {{ root?: string, groups?: string[], apply?: boolean }} options
 */
export function runHousekeep({ root = repoRoot, groups = GROUPS, apply = false } = {}) {
  const selected = new Set(groups);
  const targets = collectTargets(root).filter((item) => selected.has(item.group));
  const lines = [];

  for (const group of GROUPS.filter((name) => selected.has(name))) {
    const items = targets.filter((item) => item.group === group);
    lines.push(group);
    if (items.length === 0) {
      lines.push('  nothing to remove');
      continue;
    }
    for (const item of items) {
      lines.push(`  ${item.rel}  ${formatBytes(item.bytes)}`);
    }
  }

  const total = targets.reduce((sum, item) => sum + item.bytes, 0);
  lines.push(`Total ${formatBytes(total)}`);

  if (!apply) {
    lines.push('Report only. Re-run with --builds, --caches, --tests, or --all to delete.');
    return { targets, deleted: 0, lines };
  }

  let deleted = 0;
  for (const item of targets) {
    rmSync(item.abs, { recursive: true, force: true });
    deleted++;
  }
  lines.push(`Deleted ${deleted} path${deleted === 1 ? '' : 's'}`);
  return { targets, deleted, lines };
}

function parseArgs(argv) {
  const flags = new Set(argv);
  const known = new Set(['--builds', '--caches', '--tests', '--all']);
  for (const flag of flags) {
    if (!known.has(flag)) {
      throw new Error(`Unknown flag ${flag}`);
    }
  }
  if (flags.size === 0) return { groups: GROUPS, apply: false };
  if (flags.has('--all')) return { groups: GROUPS, apply: true };
  const groups = GROUPS.filter((name) => flags.has(`--${name}`));
  return { groups, apply: true };
}

const invoked = process.argv[1]?.replaceAll('\\', '/').endsWith('/scripts/housekeep.mjs');
if (invoked) {
  try {
    const { groups, apply } = parseArgs(process.argv.slice(2));
    const { lines } = runHousekeep({ groups, apply });
    console.log(lines.join('\n'));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}
