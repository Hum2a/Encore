#!/usr/bin/env node
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { generateMissingKeys } from './lib/keys.mjs';
import { ENCORE_ENVS, envFilePath, mirrorDevVarsToApi } from './lib/env-files.mjs';

const paths = ENCORE_ENVS.flatMap((env) => [envFilePath('env', env), envFilePath('dev.vars', env)]);

const added = generateMissingKeys(...paths);
mirrorDevVarsToApi();

if (added.length === 0) {
  console.log(
    'keys:generate — all rotatable secrets already present across local/staging/production.',
  );
  console.log('  To mint new values: npm run keys:rotate');
} else {
  console.log(`keys:generate — generated ${added.length} key(s): ${added.join(', ')}`);
  console.log(
    `  Written to: ${paths.map((p) => relative(root, p)).join(', ')} (+ mirrored apps/api/.dev.vars*)`,
  );
}
