#!/usr/bin/env node
/**
 * Summit server verification (D10): build the battle engine as a separate
 * Worker module, `apps/api/src/summit-verify-engine.mjs` (git-ignored). The
 * API loads it with a dynamic import only when `SUMMIT_SERVER_VERIFY=true`,
 * so the default Worker bundle never carries the simulator.
 *
 *   npm run summit:verify:engine            build and report the size
 *
 * To deploy it (paid Workers plan), add to apps/api/wrangler.toml:
 *   find_additional_modules = true
 *   base_dir = "src"
 *   rules = [{ type = "ESModule", globs = ["summit-verify-engine.mjs"], fallthrough = false }]
 * then set SUMMIT_SERVER_VERIFY = "true" for the environment.
 */
import { statSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { importSource } from './lib/summit-engine-build.mjs';
import { fromRoot } from './lib/paths.mjs';

const { summitEngineEsbuildStub } = await importSource(
  'packages/battle-engine/build/vite-plugin.ts',
);

const outfile = fromRoot('apps/api/src/summit-verify-engine.mjs');
await build({
  entryPoints: [fromRoot('packages/battle-engine/src/runtime.ts')],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  keepNames: true,
  legalComments: 'none',
  plugins: [summitEngineEsbuildStub()],
  logLevel: 'warning',
});
const raw = statSync(outfile).size;
const gzip = gzipSync(readFileSync(outfile)).length;
console.log(
  `summit:verify:engine - ${outfile} (${(raw / 1024).toFixed(0)} KB raw, ${(gzip / 1024).toFixed(0)} KB gzip)`,
);
