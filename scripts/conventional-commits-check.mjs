#!/usr/bin/env node
/**
 * Verify PR commits follow Conventional Commits (for CI).
 * Usage: node scripts/conventional-commits-check.mjs [base_sha]
 */
import { execSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const base = process.argv[2] ?? process.env.GITHUB_BASE_SHA ?? 'HEAD~1';
const pattern =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([\w\-./]+\))?!?: .+/;

let range;
try {
  execSync('git rev-parse HEAD', { stdio: 'pipe', cwd: fromRoot() });
  range = `${base}..HEAD`;
} catch {
  console.log('conventional-commits — not a git repo, skipping.');
  process.exit(0);
}

let log;
try {
  // Skip merge commits: pull_request checkouts include GitHub's synthetic
  // "Merge <sha> into <sha>" commit, which is not a Conventional Commit.
  log = execSync(`git log ${range} --no-merges --pretty=format:%s`, {
    encoding: 'utf8',
    cwd: fromRoot(),
  }).trim();
} catch {
  console.log('conventional-commits — no commits to check.');
  process.exit(0);
}

if (!log) {
  console.log('conventional-commits — no commits in range.');
  process.exit(0);
}

const failures = [];
for (const subject of log.split('\n')) {
  if (!pattern.test(subject)) failures.push(subject);
}

if (failures.length > 0) {
  console.error('conventional-commits — invalid commit message(s):');
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}

console.log('conventional-commits — all messages valid.');
