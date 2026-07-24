#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePoolEntry } from '@encore/pool-generator';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  let file = 'reports/weave-pool.json';
  for (const arg of argv) {
    if (arg.startsWith('--in=')) file = arg.slice(5);
  }
  return resolve(root, file);
}

const path = parseArgs(process.argv.slice(2));
const data = JSON.parse(readFileSync(path, 'utf8'));
const puzzles = data.puzzles ?? data;
let ok = 0;
let bad = 0;
for (const p of puzzles) {
  if (validatePoolEntry(p)) ok += 1;
  else {
    bad += 1;
    console.error('invalid', p.seed ?? p.encodedPuzzle?.slice(0, 24));
  }
}
console.log(`validated ${ok} ok, ${bad} bad (${path})`);
if (bad > 0) process.exit(1);
