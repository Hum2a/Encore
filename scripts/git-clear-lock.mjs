#!/usr/bin/env node
/**
 * Remove leftover Git lock files (usually .git/index.lock after a killed git).
 *
 * Do not run this while a git command is still running.
 *
 * Usage:
 *   npm run git:clear-lock
 */
import { existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fromRoot, root } from './lib/paths.mjs';

function rel(path) {
  return relative(root, path).replaceAll('\\', '/');
}

const gitDir = fromRoot('.git');

if (!existsSync(gitDir)) {
  console.error('No .git directory found.');
  process.exit(1);
}

function collectLocks(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectLocks(path));
    } else if (entry.name.endsWith('.lock')) {
      out.push(path);
    }
  }
  return out;
}

const locks = collectLocks(gitDir);
if (locks.length === 0) {
  console.log('No git lock files found.');
  process.exit(0);
}

let removed = 0;
for (const path of locks) {
  try {
    unlinkSync(path);
    removed += 1;
    console.log(`Removed ${rel(path)}`);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      console.log(`${rel(path)} already gone`);
      continue;
    }
    throw err;
  }
}

if (removed === 0) {
  console.log('No git lock files left to remove.');
}
