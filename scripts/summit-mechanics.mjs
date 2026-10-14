#!/usr/bin/env node
/**
 * Gen 3 mechanics fixtures (packages/battle-engine/src/__fixtures__/mechanics).
 *
 *   npm run summit:mechanics                       verify the pinned goldens
 *   npm run summit:mechanics -- --update           re-search every seed (review the diff!)
 *   npm run summit:mechanics -- --update --only=a,b   re-search some fixtures, keep the rest
 *
 * Translated text for these fixtures is checked by packages/game-summit/src/text.
 */
import { spawnSync } from 'node:child_process';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice('--only='.length);
const env = { ...process.env };
if (args.includes('--update')) env.SUMMIT_MECHANICS_UPDATE = '1';
if (only) env.SUMMIT_MECHANICS_ONLY = only;
const result = spawnSync('npx', ['vitest', 'run', 'src/mechanics.test.ts'], {
  cwd: fromRoot('packages/battle-engine'),
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
