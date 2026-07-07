#!/usr/bin/env node
import { fromRoot } from './lib/paths.mjs';
import { generateMissingKeys } from './lib/keys.mjs';

const added = generateMissingKeys(fromRoot('.env'), fromRoot('.dev.vars'));

if (added.length === 0) {
  console.log('keys:generate — all signing keys already present.');
} else {
  console.log(`keys:generate — generated ${added.length} key(s): ${added.join(', ')}`);
  console.log('  Written to .env and .dev.vars (never commit these files).');
}
