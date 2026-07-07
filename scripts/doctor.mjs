#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nvmrc = readFileSync(join(root, '.nvmrc'), 'utf8').trim();
const nodeMajor = process.versions.node.split('.')[0];
const expectedMajor = nvmrc.split('.')[0];

let ok = true;

if (nodeMajor !== expectedMajor) {
  console.warn(`⚠️  Node ${process.versions.node} — .nvmrc expects ${nvmrc}`);
  ok = false;
} else {
  console.log(`✓ Node ${process.versions.node}`);
}

for (const cmd of ['npm --version', 'npx tsc --version']) {
  try {
    const out = execSync(cmd, { encoding: 'utf8' }).trim();
    console.log(`✓ ${cmd.split(' ')[0]} ${out}`);
  } catch {
    console.warn(`⚠️  ${cmd} failed`);
    ok = false;
  }
}

if (!existsSync(join(root, 'node_modules'))) {
  console.warn('⚠️  node_modules missing — run npm install');
  ok = false;
} else {
  console.log('✓ node_modules present');
}

console.log(ok ? '\n✅ doctor: healthy\n' : '\n⚠️  doctor: issues found\n');
process.exit(ok ? 0 : 1);
