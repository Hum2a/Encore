#!/usr/bin/env node
import { spawnSync, execSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));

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

function git(cwd, args) {
  return execSync(`git ${args}`, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function runCheck(cwd, base) {
  return spawnSync(process.execPath, [join(cwd, 'scripts/conventional-commits-check.mjs'), base], {
    cwd,
    encoding: 'utf8',
  });
}

function seedRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'encore-conventional-commits-'));
  mkdirSync(join(dir, 'scripts/lib'), { recursive: true });
  cpSync(
    join(scriptsDir, 'conventional-commits-check.mjs'),
    join(dir, 'scripts/conventional-commits-check.mjs'),
  );
  cpSync(join(scriptsDir, 'lib/paths.mjs'), join(dir, 'scripts/lib/paths.mjs'));

  git(dir, 'init -b master');
  git(dir, 'config user.email ci@example.com');
  git(dir, 'config user.name CI');
  git(dir, 'config commit.gpgsign false');
  writeFileSync(join(dir, 'README.md'), 'base\n');
  git(dir, 'add README.md');
  git(dir, 'commit -m "chore: seed repository"');
  return dir;
}

const dir = seedRepo();

try {
  test('ignores GitHub-style merge commits and accepts conventional subjects', () => {
    const base = git(dir, 'rev-parse HEAD');
    git(dir, 'checkout -b feature');
    writeFileSync(join(dir, 'feature.txt'), 'ok\n');
    git(dir, 'add feature.txt');
    git(dir, 'commit -m "fix: keep conventional commits green"');
    git(dir, 'checkout master');
    const featureSha = git(dir, 'rev-parse feature');
    git(dir, `merge --no-ff -m "Merge ${featureSha} into ${base}" feature`);

    const subjects = git(dir, `log ${base}..HEAD --pretty=format:%s`);
    assert(subjects.includes(`Merge ${featureSha} into ${base}`), 'range includes merge subject');

    const result = runCheck(dir, base);
    assert(
      result.status === 0,
      `expected pass, got ${result.status}: ${result.stderr || result.stdout}`,
    );
    assert(
      (result.stdout || '').includes('all messages valid'),
      `unexpected output: ${result.stdout}`,
    );
  });

  test('still rejects a non-conventional non-merge commit beside a merge', () => {
    const base = git(dir, 'rev-parse HEAD');
    git(dir, 'checkout -b bad-feature');
    writeFileSync(join(dir, 'bad.txt'), 'nope\n');
    git(dir, 'add bad.txt');
    git(dir, 'commit -m "WIP invalid subject"');
    git(dir, 'checkout master');
    const featureSha = git(dir, 'rev-parse bad-feature');
    git(dir, `merge --no-ff -m "Merge ${featureSha} into ${base}" bad-feature`);

    const result = runCheck(dir, base);
    const output = `${result.stdout || ''}${result.stderr || ''}`;
    assert(result.status === 1, `expected fail, got ${result.status}: ${output}`);
    assert(output.includes('WIP invalid subject'), `missing invalid subject: ${output}`);
    assert(
      !output.includes(`Merge ${featureSha} into ${base}`),
      `merge subject was flagged: ${output}`,
    );
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\nconventional-commits tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
