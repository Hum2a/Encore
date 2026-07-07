#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';
import { parseEnvKeys } from './lib/env-merge.mjs';

const examplePath = fromRoot('.dev.vars.example');
const targetPath = fromRoot('.dev.vars');

if (!existsSync(examplePath)) {
  console.error('setup:dev-vars:sync — .dev.vars.example not found.');
  process.exit(1);
}

const exampleKeys = parseEnvKeys(readFileSync(examplePath, 'utf8'));
const targetKeys = existsSync(targetPath)
  ? parseEnvKeys(readFileSync(targetPath, 'utf8'))
  : new Map();

const missingInTarget = [...exampleKeys.keys()].filter((k) => !targetKeys.has(k));
const extraInTarget = [...targetKeys.keys()].filter((k) => !exampleKeys.has(k));

if (missingInTarget.length === 0 && extraInTarget.length === 0) {
  console.log('setup:dev-vars:sync — .dev.vars matches .dev.vars.example.');
  process.exit(0);
}

// Append only missing keys; never remove extras or overwrite values
if (missingInTarget.length > 0) {
  const exampleLines = readFileSync(examplePath, 'utf8').split(/\r?\n/);
  const toAdd = [];
  for (const line of exampleLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      if (toAdd.length > 0 || missingInTarget.some((k) => exampleLines.includes(`${k}=`))) {
        // skip orphan comments
      }
      continue;
    }
    const key = trimmed.split('=')[0].trim();
    if (missingInTarget.includes(key)) toAdd.push(line);
  }

  let content = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : '';
  if (content.length > 0 && !content.endsWith('\n')) content += '\n';
  content += '\n# Added by setup:dev-vars:sync\n' + toAdd.join('\n') + '\n';
  writeFileSync(targetPath, content);
  console.log(
    `setup:dev-vars:sync — added ${missingInTarget.length} missing key(s): ${missingInTarget.join(', ')}`,
  );
} else {
  console.log('setup:dev-vars:sync — no missing keys.');
}

if (extraInTarget.length > 0) {
  console.log(
    `  (note: ${extraInTarget.length} extra key(s) in .dev.vars preserved: ${extraInTarget.join(', ')})`,
  );
}
