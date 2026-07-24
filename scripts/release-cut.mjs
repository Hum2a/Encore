#!/usr/bin/env node
/**
 * Local release cut: ensure changeset → version + sync → commit.
 * Usage:
 *   npm run release:cut
 *   npm run release:cut -- --patch|--minor|--major
 *   npm run release:cut -- --push
 */
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
const push = args.includes('--push');
const wantBump = args.includes('--major')
  ? 'major'
  : args.includes('--minor')
    ? 'minor'
    : args.includes('--patch')
      ? 'patch'
      : null;

function run(cmd, opts = {}) {
  execSync(cmd, { stdio: 'inherit', cwd: fromRoot(), ...opts });
}

function porcelain() {
  return execSync('git status --porcelain', { encoding: 'utf8', cwd: fromRoot() }).trim();
}

function listChangesets() {
  const dir = fromRoot('.changeset');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md');
}

const dirty = porcelain();
if (dirty) {
  const lines = dirty.split('\n').filter(Boolean);
  const allowed = lines.every((line) => {
    const path = line.slice(3).trim().replace(/\\/g, '/');
    return path.startsWith('.changeset/') || path === '.changeset';
  });
  if (!allowed) {
    console.error(
      'release:cut — aborting: working tree is dirty (only .changeset/ changes allowed).',
    );
    console.error(dirty);
    process.exit(1);
  }
}

let changesets = listChangesets();
if (changesets.length === 0) {
  if (!wantBump) {
    console.error(
      'release:cut — no changeset found. Pass --patch|--minor|--major or run npm run changeset.',
    );
    process.exit(1);
  }
  console.log(`release:cut — creating ${wantBump} changeset…`);
  run(`node scripts/release-patch.mjs --${wantBump}`);
  changesets = listChangesets();
}

const beforeVersion = JSON.parse(
  readFileSync(fromRoot('packages/shared/package.json'), 'utf8'),
).version;

console.log('release:cut — npm run version…');
run('npm run version');

const afterVersion = JSON.parse(
  readFileSync(fromRoot('packages/shared/package.json'), 'utf8'),
).version;

if (afterVersion === beforeVersion) {
  console.error('release:cut — version did not change; check changeset contents.');
  process.exit(1);
}

const status = porcelain();
if (!status) {
  console.error('release:cut — nothing to commit after version.');
  process.exit(1);
}

run('git add package.json packages apps tooling CHANGELOG.md README.md docs/index.md .changeset');
try {
  run('git add -u');
} catch {
  /* ignore */
}

const msg = `chore: release v${afterVersion}`;
run(`git commit -m ${JSON.stringify(msg)}`);

console.log(`\nrelease:cut — committed ${msg}`);
if (push) {
  console.log('release:cut — pushing…');
  run('git push -u origin HEAD');
  console.log(
    'release:cut — pushed. Open/merge PR if needed, then tag with npm run release or gh release.',
  );
} else {
  console.log(
    'release:cut — done (no push). Tag with `npm run release` or create a GitHub Release when ready.',
  );
  console.log('            Pass --push to push this branch.');
}
