#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { parseEnvKeys } from './lib/env-merge.mjs';
import {
  ENCORE_ENVS,
  exampleFilePath,
  envFilePath,
  mirrorDevVarsToApi,
} from './lib/env-files.mjs';

for (const env of ENCORE_ENVS) {
  const examplePath = exampleFilePath('dev.vars', env);
  const targetPath = envFilePath('dev.vars', env);
  const label = relative(root, targetPath);

  if (!existsSync(examplePath)) {
    console.error(`setup:dev-vars:sync — missing ${examplePath}`);
    process.exit(1);
  }

  const exampleKeys = parseEnvKeys(readFileSync(examplePath, 'utf8'));
  let targetContent = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : '';
  const targetKeys = parseEnvKeys(targetContent);

  const missing = [...exampleKeys.keys()].filter((k) => !targetKeys.has(k));
  if (missing.length > 0) {
    const lines = missing.map((k) => `${k}=${exampleKeys.get(k) ?? ''}`);
    if (targetContent.length > 0 && !targetContent.endsWith('\n')) targetContent += '\n';
    targetContent += `\n# Added by setup:dev-vars:sync (${env})\n${lines.join('\n')}\n`;
    writeFileSync(targetPath, targetContent, 'utf8');
    console.log(`setup:dev-vars:sync — ${label}: added ${missing.join(', ')}`);
  } else {
    console.log(`setup:dev-vars:sync — ${label}: matches example keys`);
  }

  const extra = [...targetKeys.keys()].filter((k) => !exampleKeys.has(k));
  if (extra.length) {
    console.log(`  (extra keys preserved: ${extra.join(', ')})`);
  }
}

const mirrored = mirrorDevVarsToApi();
if (mirrored.length) {
  console.log(`setup:dev-vars:sync — mirrored to apps/api/ (${mirrored.join(', ')})`);
}
