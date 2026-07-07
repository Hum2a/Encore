#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const nvmrc = readFileSync(fromRoot('.nvmrc'), 'utf8').trim();
const expectedMajor = nvmrc.split('.')[0];
const actualMajor = process.versions.node.split('.')[0];

console.log('setup — Encore developer bootstrap\n');

if (actualMajor !== expectedMajor) {
  console.warn(`⚠️  Node ${process.versions.node} — .nvmrc expects ${nvmrc}`);
  console.warn('   Install the correct version (nvm use) and re-run setup.\n');
}

console.log('→ Checking prerequisites…');
console.log(`  Node ${process.versions.node} (want ${nvmrc})`);

console.log('→ Installing dependencies…');
execSync('npm install', { stdio: 'inherit', cwd: fromRoot() });

console.log('\n→ Merging environment templates…');
execSync('node scripts/setup-env-merge.mjs', { stdio: 'inherit', cwd: fromRoot() });
execSync('node scripts/setup-dev-vars-merge.mjs', { stdio: 'inherit', cwd: fromRoot() });

console.log('\n→ Generating signing keys (if missing)…');
execSync('node scripts/keys-generate.mjs', { stdio: 'inherit', cwd: fromRoot() });

console.log('\n→ Preparing database (stub until Phase 4)…');
execSync('npm run db:prepare', { stdio: 'inherit', cwd: fromRoot() });

console.log('\n→ Syncing agent rules and ignore files…');
execSync('node scripts/rules-sync.mjs', { stdio: 'inherit', cwd: fromRoot() });
execSync('node scripts/ignore-sync.mjs', { stdio: 'inherit', cwd: fromRoot() });

console.log('\n→ Running doctor…');
try {
  execSync('node scripts/doctor.mjs', { stdio: 'inherit', cwd: fromRoot() });
} catch {
  console.warn('⚠️  doctor reported issues — see above.');
}

console.log("\n✅ You're ready → next: npm run dev\n");
