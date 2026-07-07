#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

function gitStatus() {
  return execSync('git status --porcelain', { encoding: 'utf8', cwd: fromRoot() }).trim();
}

const dirty = gitStatus();
if (dirty) {
  console.error('release — aborting: working tree is dirty.');
  console.error(dirty);
  process.exit(1);
}

console.log('release — running check…');
execSync('npm run check', { stdio: 'inherit', cwd: fromRoot() });

console.log('release — building…');
execSync('npm run build', { stdio: 'inherit', cwd: fromRoot() });

const version = JSON.parse(
  execSync(
    "node -e \"console.log(JSON.parse(require('fs').readFileSync('package.json')).version)\"",
    {
      encoding: 'utf8',
      cwd: fromRoot(),
    },
  ).trim(),
);

try {
  execSync(`git rev-parse v${version}`, { stdio: 'pipe', cwd: fromRoot() });
  console.error(`release — aborting: tag v${version} already exists.`);
  process.exit(1);
} catch {
  // tag does not exist — good
}

console.log(`release — publishing v${version}…`);
execSync('npx changeset publish', { stdio: 'inherit', cwd: fromRoot() });

console.log(`\nrelease — done. Tag v${version} created.\n`);
