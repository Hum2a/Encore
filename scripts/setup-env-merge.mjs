#!/usr/bin/env node
import { fromRoot } from './lib/paths.mjs';
import { mergeEnvFiles } from './lib/env-merge.mjs';
import { ENCORE_ENVS, exampleFilePath, envFilePath } from './lib/env-files.mjs';

for (const env of ENCORE_ENVS) {
  const examplePath = exampleFilePath('env', env);
  const targetPath = envFilePath('env', env);
  const label = targetPath.replace(fromRoot() + '\\', '').replace(fromRoot() + '/', '');
  const result = mergeEnvFiles({
    examplePath,
    targetPath,
    header: `# Added by setup:env:merge (${env})`,
  });
  if (result.added.length === 0) {
    console.log(`setup:env:merge — ${label} up to date`);
  } else {
    console.log(`setup:env:merge — added ${result.added.length} key(s) to ${label}:`);
    for (const key of result.added) console.log(`  + ${key}`);
  }
}
