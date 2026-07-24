#!/usr/bin/env node
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { KEY_DEFINITIONS, readKeyValues, maskValue } from './lib/keys.mjs';
import { ENCORE_ENVS, envFilePath } from './lib/env-files.mjs';

console.log('keys:show — rotatable secrets (masked):\n');

for (const env of ENCORE_ENVS) {
  const envPath = envFilePath('env', env);
  const varsPath = envFilePath('dev.vars', env);
  const envKeys = readKeyValues(envPath);
  const devKeys = readKeyValues(varsPath);
  console.log(`── ${env} ──`);
  for (const def of KEY_DEFINITIONS) {
    const envVal = envKeys.get(def.name);
    const devVal = devKeys.get(def.name);
    const tag = def.group === 'internal' ? 'internal' : 'signing';
    console.log(`  ${def.name} (${tag})`);
    console.log(`    ${relative(root, envPath)}: ${envVal ? maskValue(envVal) : '(missing)'}`);
    console.log(`    ${relative(root, varsPath)}: ${devVal ? maskValue(devVal) : '(missing)'}`);
  }
  console.log('');
}

console.log('Fill missing:  npm run keys:generate');
console.log('Rotate:        npm run keys:rotate -- --group internal');
console.log('Rotate+sync:   npm run keys:rotate -- --env staging --sync');
