#!/usr/bin/env node
/**
 * Merge missing keys from `.dev.vars*.example` → `.dev.vars*` (local / staging / production),
 * then mirror root files into `apps/api/` for Wrangler.
 * Adds both active `KEY=` and commented `# KEY=` templates; never overwrites existing keys.
 */
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { mergeEnvFiles } from './lib/env-merge.mjs';
import { ENCORE_ENVS, exampleFilePath, envFilePath, mirrorDevVarsToApi } from './lib/env-files.mjs';

for (const env of ENCORE_ENVS) {
  const examplePath = exampleFilePath('dev.vars', env);
  const targetPath = envFilePath('dev.vars', env);
  const label = relative(root, targetPath);
  const result = mergeEnvFiles({
    examplePath,
    targetPath,
    header: `# Added by setup:dev-vars:merge (${env}) — new keys from example`,
  });
  if (result.added.length === 0) {
    console.log(`setup:dev-vars:merge — ${label} up to date`);
  } else {
    console.log(`setup:dev-vars:merge — added ${result.added.length} key(s) to ${label}:`);
    for (const key of result.added) console.log(`  + ${key}`);
  }
}

const mirrored = mirrorDevVarsToApi();
if (mirrored.length) {
  console.log(
    `setup:dev-vars:merge — mirrored to apps/api/: ${mirrored.map((e) => (e === 'local' ? '.dev.vars' : `.dev.vars.${e}`)).join(', ')}`,
  );
}
