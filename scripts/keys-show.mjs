#!/usr/bin/env node
import { fromRoot } from './lib/paths.mjs';
import { KEY_DEFINITIONS, readKeyValues, maskValue } from './lib/keys.mjs';

const envKeys = readKeyValues(fromRoot('.env'));
const devKeys = readKeyValues(fromRoot('.dev.vars'));

console.log('keys:show — signing keys (masked):\n');

for (const def of KEY_DEFINITIONS) {
  const envVal = envKeys.get(def.name);
  const devVal = devKeys.get(def.name);
  console.log(`  ${def.name}`);
  console.log(`    .env:       ${envVal ? maskValue(envVal) : '(missing)'}`);
  console.log(`    .dev.vars:  ${devVal ? maskValue(devVal) : '(missing)'}`);
}

console.log('\nRun `npm run keys:generate` to create missing keys.');
