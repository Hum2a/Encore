#!/usr/bin/env node
/**
 * Merge missing keys from `.env*.example` → `.env*` (local / staging / production).
 * Adds both active `KEY=` and commented `# KEY=` templates; never overwrites existing keys.
 */
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { mergeEnvFiles } from './lib/env-merge.mjs';
import { ENCORE_ENVS, exampleFilePath, envFilePath } from './lib/env-files.mjs';

for (const env of ENCORE_ENVS) {
  const examplePath = exampleFilePath('env', env);
  const targetPath = envFilePath('env', env);
  const label = relative(root, targetPath);
  const result = mergeEnvFiles({
    examplePath,
    targetPath,
    header: `# Added by setup:env:merge (${env}) — new keys from example`,
  });
  if (result.added.length === 0) {
    console.log(`setup:env:merge — ${label} up to date`);
  } else {
    console.log(`setup:env:merge — added ${result.added.length} key(s) to ${label}:`);
    for (const key of result.added) console.log(`  + ${key}`);
  }
}
