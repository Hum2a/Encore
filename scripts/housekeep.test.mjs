#!/usr/bin/env node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runHousekeep } from './housekeep.mjs';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const dir = mkdtempSync(join(tmpdir(), 'encore-housekeep-'));

function seed() {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const files = [
    'apps/web/dist/app.js',
    'apps/web/tsconfig.tsbuildinfo',
    'apps/api/.wrangler/state.json',
    'apps/api/src/summit-verify-engine.mjs',
    'node_modules/.vite/deps/x.js',
    'node_modules/left-package/index.js',
    '.turbo/cache.json',
    'coverage/lcov.info',
    'playwright/.cache/browser',
    'dev.log',
    '.env',
    'packages/game-summit/src/generated/pool.json',
  ];
  for (const rel of files) {
    const abs = join(dir, ...rel.split('/'));
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, 'x');
  }
}

try {
  test('report leaves every file in place', () => {
    seed();
    const { deleted, lines } = runHousekeep({ root: dir, apply: false });
    assert(deleted === 0, 'report must not delete');
    assert(existsSync(join(dir, 'apps/web/dist/app.js')), 'dist remains');
    assert(existsSync(join(dir, 'node_modules/.vite/deps/x.js')), 'vite cache remains');
    assert(
      lines.some((line) => line.startsWith('Report only')),
      'report notice',
    );
  });

  test('caches flag removes tool caches only', () => {
    seed();
    const { deleted } = runHousekeep({ root: dir, groups: ['caches'], apply: true });
    assert(deleted === 2, `expected 2 cache paths, got ${deleted}`);
    assert(!existsSync(join(dir, 'node_modules/.vite')), 'vite cache removed');
    assert(!existsSync(join(dir, '.turbo')), 'turbo cache removed');
    assert(existsSync(join(dir, 'apps/web/dist/app.js')), 'dist kept');
    assert(existsSync(join(dir, 'node_modules/left-package/index.js')), 'installed package kept');
    assert(existsSync(join(dir, '.env')), 'env kept');
  });

  test('builds flag removes build output only', () => {
    seed();
    runHousekeep({ root: dir, groups: ['builds'], apply: true });
    assert(!existsSync(join(dir, 'apps/web/dist')), 'dist removed');
    assert(!existsSync(join(dir, 'apps/web/tsconfig.tsbuildinfo')), 'tsbuildinfo removed');
    assert(!existsSync(join(dir, 'apps/api/.wrangler')), 'wrangler state removed');
    assert(
      !existsSync(join(dir, 'apps/api/src/summit-verify-engine.mjs')),
      'verify engine removed',
    );
    assert(existsSync(join(dir, 'coverage/lcov.info')), 'coverage kept');
    assert(
      existsSync(join(dir, 'packages/game-summit/src/generated/pool.json')),
      'generated source kept',
    );
    assert(existsSync(join(dir, '.env')), 'env kept');
  });

  test('tests flag removes reports, playwright cache, and root logs', () => {
    seed();
    runHousekeep({ root: dir, groups: ['tests'], apply: true });
    assert(!existsSync(join(dir, 'coverage')), 'coverage removed');
    assert(!existsSync(join(dir, 'playwright/.cache')), 'playwright cache removed');
    assert(!existsSync(join(dir, 'dev.log')), 'root log removed');
    assert(existsSync(join(dir, 'apps/web/dist/app.js')), 'dist kept');
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
