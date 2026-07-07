#!/usr/bin/env node
import { fromRoot } from './lib/paths.mjs';
import { mergeEnvFiles } from './lib/env-merge.mjs';

const result = mergeEnvFiles({
  examplePath: fromRoot('.dev.vars.example'),
  targetPath: fromRoot('.dev.vars'),
  header: '# Added by setup:dev-vars:merge',
});

if (result.added.length === 0) {
  console.log('setup:dev-vars:merge — .dev.vars is up to date (no keys added).');
} else {
  console.log(`setup:dev-vars:merge — added ${result.added.length} key(s) to .dev.vars:`);
  for (const key of result.added) console.log(`  + ${key}`);
}
