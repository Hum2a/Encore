#!/usr/bin/env node
import { fromRoot } from './lib/paths.mjs';
import { mergeEnvFiles } from './lib/env-merge.mjs';

const result = mergeEnvFiles({
  examplePath: fromRoot('.env.example'),
  targetPath: fromRoot('.env'),
  header: '# Added by setup:env:merge',
});

if (result.added.length === 0) {
  console.log('setup:env:merge — .env is up to date (no keys added).');
} else {
  console.log(`setup:env:merge — added ${result.added.length} key(s) to .env:`);
  for (const key of result.added) console.log(`  + ${key}`);
}
